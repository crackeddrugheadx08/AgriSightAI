import unittest
from unittest.mock import patch

from ask_agrisight import AskLocation, AskQuestion, answer_question
from launcher_revision import current_api


class LauncherRegressionTests(unittest.TestCase):
    def test_old_healthy_server_is_stale(self):
        health = {"message": "AgriSightAI API is running", "demo_mode": False}
        self.assertFalse(current_api(health, "current"))
        self.assertFalse(current_api(dict(health, backend_revision="older"), "current"))
        self.assertTrue(current_api(dict(health, backend_revision="current"), "current"))

    @patch.dict("os.environ", {"GEMINI_API_KEY": ""})
    def test_informal_treatment_with_no_provider(self):
        for text in ["what med should i buy from this ?", "what meds should i buy for this"]:
            with self.subTest(text=text):
                question = AskQuestion(question=text, language="en")
                reply = answer_question("Tomato Early Blight", question)
                self.assertEqual(reply["status"], "needs_location")
                question.location = AskLocation(country="India", region="Karnataka")
                with patch("ask_agrisight.treatment_lookup", return_value={"status": "no_local_guidance"}) as lookup:
                    reply = answer_question("Tomato Early Blight", question)
                lookup.assert_called_once_with("Tomato Early Blight", question.location)
                self.assertEqual(reply["status"], "no_local_guidance")
                self.assertFalse(reply["advice"])
                self.assertIn("umn-early", [source["id"] for source in reply["official"]])
