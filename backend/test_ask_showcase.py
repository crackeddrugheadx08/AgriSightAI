import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from hashlib import sha256

import ask_agrisight as ask
import ask_research as research


def model(**fields):
    return dict({"treatment": False, "target": "", "country": "", "region": "", "search_query": "",
                 "follow_up": "", "points": [], "relevant_results": []}, **fields)


class AskShowcaseTests(unittest.TestCase):
    def submit(self, text, **kwargs):
        return ask.answer_question("Tomato Early Blight", ask.AskQuestion(question=text, language="en", **kwargs))

    @patch.dict("os.environ", GEMINI_API_KEY="fixture")
    @patch.object(ask, "generate_answer")
    def test_uncapped_mixed_answer_and_history(self, provider):
        paragraphs = ["## Plot plan\n" + "Mulch and inspect each row. " * 25] * 5
        provider.return_value = model(points=[dict(text=text, source_id="general") for text in paragraphs])
        answer = self.submit("Can I revise the plan for two workers?", history=[{"question": "Plan for 300 plants", "reply": "Start with drip lines."}])
        self.assertEqual(answer["status"], "answered")
        self.assertEqual([p["text"] for p in answer["advice"]], paragraphs)
        self.assertIn("300 plants", provider.call_args.args[1]["recent_conversation"][0]["question"])

    @patch.dict("os.environ", GEMINI_API_KEY="fixture")
    @patch.object(ask, "generate_answer")
    def test_sanitized_provider_failures(self, provider):
        for failure, reason in [(HTTPError("example", 429, "", {}, None), "quota"), (TimeoutError(), "timeout"),
                                (ValueError(), "invalid_output")]:
            provider.side_effect = failure
            answer = self.submit("How can I check my soil?")
            self.assertEqual((answer["status"], answer["reason"]), ("unavailable", reason))
            self.assertTrue(answer["request_id"] and answer["official"])

    @patch.dict("os.environ", GEMINI_API_KEY="fixture")
    @patch.object(ask, "generate_answer")
    @patch.object(ask, "search")
    def test_one_acre_plan_survives_bad_citations_after_search(self, search, provider):
        search.return_value = {}, "completed"
        provider.side_effect = [model(search_query="tomato planting"), model(
            points=[{"text": "Mark [planting rows](https://invented.invalid) and a path for harvesting.", "source_id": "invented"},
                    {"text": "Water at the base of each plant.", "source_id": "umn-growing"}],
            relevant_results=["invented", "umn-growing", None, {"bad": "id"}])]
        reply = self.submit("i got 1 acre of land so how to plant tomatoes in it")
        self.assertEqual((reply["status"], reply["reason"]), ("answered", None))
        self.assertEqual(reply["advice"][0], {"id": None, "text": "Mark planting rows and a path for harvesting."})
        self.assertEqual(reply["advice"][1]["url"], ask.CATALOG["official"]["umn-growing"]["url"])
        self.assertEqual([s["id"] for s in reply["official"]], ["umn-growing"])
        self.assertEqual(reply["retrieved"], [])

    @patch.dict("os.environ", GEMINI_API_KEY="fixture")
    @patch.object(ask, "generate_answer")
    @patch.object(ask, "treatment_lookup")
    def test_unverified_product_never_becomes_general_guidance(self, lookup, provider):
        lookup.return_value = {"status": "no_local_guidance", "sources": [], "leads": []}
        provider.return_value = model(treatment=True, target="Tomato Early Blight", points=[
            {"text": "Buy Example Brand.", "kind": "product", "source_id": "general"},
            {"text": "Locally approved product.", "kind": "guidance", "source_id": "invented"},
            {"text": "Plan space for harvest paths.", "kind": "guidance", "source_id": "general"}])
        reply = self.submit("What spray can I buy and how should I plan harvest access?",
                            location={"country": "Canada", "region": "Ontario"})
        self.assertEqual(reply["status"], "no_local_guidance")
        self.assertEqual(reply["advice"], [{"id": None, "text": "Plan space for harvest paths."}])
        self.assertFalse(reply["treatment"]["leads"])
        lookup.assert_called_once()

    @patch.dict("os.environ", GEMINI_API_KEY="")
    def test_missing_key(self):
        answer = self.submit("Which photos should I take?")
        self.assertEqual(answer["reason"], "missing_key")
        self.assertEqual(answer["official"][0]["id"], "uvm-diagnostic-photos")

    @patch.dict("os.environ", GEMINI_API_KEY="fixture")
    @patch.object(ask, "generate_answer")
    @patch.object(ask, "search")
    def test_live_source_resolution_and_outage(self, search, provider):
        found = {"uw-994": dict(url="https://hort.extension.wisc.edu/articles/early-blight/", title="Early Blight",
                                 publisher="UW Extension", origin="retrieved", region="WI", summary="Mulch limits splash.")}
        search.return_value = found, "completed"
        provider.side_effect = [model(search_query="early blight"), model(points=[
            {"text": "Mulch limits splash.", "source_id": "uw-994"}], relevant_results=["uw-994"])]
        reply = self.submit("Find links on early blight.")
        self.assertEqual(reply["retrieved"][0]["url"], found["uw-994"]["url"])
        self.assertFalse(reply["official"])
        search.return_value = {}, "unavailable"
        provider.side_effect = [model(search_query="early blight"), model(points=[{"text": "Inspect the lower leaves.", "source_id": "general"}])]
        reply = self.submit("Find links on early blight.")
        self.assertEqual((reply["status"], reply["search_status"]), ("answered", "unavailable"))

    @patch.dict("os.environ", GEMINI_API_KEY="fixture")
    @patch.object(ask, "generate_answer")
    @patch.object(ask, "search", return_value=({}, "completed"))
    def test_research_failure_preserves_general_plan(self, search, provider):
        plan = "Lay out access lanes and calculate seedlings from usable row length."
        provider.side_effect = [model(search_query="tomato spacing", points=[
            {"text": plan, "kind": "guidance", "source_id": "general"}]),
            HTTPError("example", 503, "", {}, None)]
        reply = self.submit("Help me plan planting on a new field.")
        self.assertEqual(provider.call_args.args[1]["draft_guidance"], [plan])
        self.assertEqual((reply["status"], reply["search_status"]), ("answered", "unavailable"))
        self.assertEqual(reply["advice"], [{"id": None, "text": plan}])
        self.assertFalse(reply["retrieved"])

    @patch.object(research, "LABEL_SHA256", sha256(b"reviewed").hexdigest())
    @patch.object(research, "fetch")
    def test_evidence_and_seller_are_independent(self, fetch):
        india = ask.AskLocation(country="India", region="Bengaluru")
        for jurisdiction, target in [(ask.AskLocation(country="USA", region="Texas"), "Tomato Early Blight"),
                                     (india, "Tomato Healthy")]:
            fetch.return_value = b"reviewed"
            self.assertEqual(research.treatment_lookup(target, jurisdiction)["status"], "no_local_guidance")
        fetch.side_effect = [b"reviewed", b"Amistar Top; entirely different formulation"]
        match = research.treatment_lookup("Tomato Early Blight", india)
        self.assertEqual(match["status"], "verified_match")
        self.assertFalse(match["leads"])
        fetch.side_effect = [b"changed", TimeoutError()]
        for _ in range(2):
            self.assertEqual(research.treatment_lookup("Tomato Early Blight", india)["status"], "search_unavailable")
