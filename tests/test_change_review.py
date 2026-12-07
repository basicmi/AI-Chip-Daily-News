import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from change_review import claims, diff_claims, compare_observations, review_queue

class ChangeReviewTests(unittest.TestCase):
    def test_claim_diff(self):
        before = {"a": {"value": 1}, "b": {"value": 2}, "d": {"value": 4}}
        after = {"a": {"value": 3}, "c": {"value": 5}, "d": {"value": 4}}
        self.assertEqual([e["kind"] for e in diff_claims(before, after)],
                         ["changed", "removed", "added"])
        self.assertEqual(diff_claims(before, before), [])

    def test_claim_preserves_scope_and_source(self):
        data = {"products": [{"id": "gpu", "sources": [{"id": "s", "url": "https://example.com"}],
                "specs": [{"key": "bw", "value": 2, "unit": "TB/s", "scope": "per chip", "sourceId": "s"}]}]}
        self.assertEqual(claims(data)["gpu:bw"]["scope"], "per chip")
        self.assertEqual(claims(data)["gpu:bw"]["sourceUrl"], "https://example.com")

    def test_observation_statuses(self):
        old = {"a": {"status": "ok", "sha256": "a", "url": "https://example.com"}}
        for status, fingerprint, expected in [
            ("ok", "a", "unchanged"), ("ok", "b", "content_changed"),
            ("error", None, "observation_failed")
        ]:
            new = {"a": {"status": status, "sha256": fingerprint, "url": "https://example.com"}}
            self.assertEqual(compare_observations(old, new)[0]["kind"], expected)
        self.assertEqual(compare_observations({}, old)[0]["kind"], "baseline")

    def test_queue_prioritizes_overdue(self):
        registry = {"sources": [
            {"id": "a", "url": "https://example.com/a", "verificationStatus": "unverified",
             "lastVerifiedAt": None, "nextReviewAt": None, "reviewIntervalDays": 90, "references": []},
            {"id": "b", "url": "https://example.com/b", "verificationStatus": "verified",
             "lastVerifiedAt": "2025-01-01", "nextReviewAt": None, "reviewIntervalDays": 90, "references": []},
        ]}
        rows = review_queue(registry, date(2026, 12, 7))
        self.assertEqual([r["sourceId"] for r in rows], ["b", "a"])
        self.assertEqual(rows[0]["reasons"], ["overdue"])
        self.assertEqual(registry["sources"][0]["verificationStatus"], "unverified")

if __name__ == "__main__":
    unittest.main()
