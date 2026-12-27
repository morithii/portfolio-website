"""Keeps the bill down. Every limit is checked before the model is called, because an AWS budget only emails you afterwards.

Money is counted in millionths of a US dollar, in whole numbers, so nothing is lost to rounding.
The visitor's IP address is never stored. It's mixed with a random value that changes every day, then hashed.
"""
from __future__ import annotations

import hashlib
import random
import secrets
import time

DAY = 86400


class LimitReached(Exception):
    """Carries which limit it was: minute, visitor or month, or feedback."""


class Limits:
    def __init__(self, db, table: str, visitor_limit: int, month_limit: int, per_minute: int):
        self.db, self.table = db, table
        self.visitor_limit, self.month_limit, self.per_minute = visitor_limit, month_limit, per_minute
        self._salt = ("", "")

    def _daily_salt(self, day: str) -> str:
        if self._salt[0] != day:
            # Whichever copy of the function gets here first today sets the value, and the rest read it
            item = self.db.update_item(
                TableName=self.table, Key={"id": {"S": f"salt#{day}"}},
                UpdateExpression="SET salt = if_not_exists(salt, :new), expires = :end",
                ExpressionAttributeValues={":new": {"S": secrets.token_hex(16)}, ":end": {"N": str(int(time.time()) + 2 * DAY)}},
                ReturnValues="ALL_NEW")
            self._salt = (day, item["Attributes"]["salt"]["S"])
        return self._salt[1]

    def keys(self, address: str) -> dict:
        now = time.gmtime()
        day = time.strftime("%Y-%m-%d", now)
        who = hashlib.sha256(f"{self._daily_salt(day)}{address}".encode()).hexdigest()[:24]
        return {"minute": f"minute#{time.strftime('%Y-%m-%dT%H:%M', now)}#{who}", "visitor": f"visitor#{day}#{who}",
                "month": f"month#{time.strftime('%Y-%m', now)}"}

    def _add(self, key: str, amount: int, limit: int, keep_days: int) -> dict:
        return {"Update": {
            "TableName": self.table, "Key": {"id": {"S": key}},
            "UpdateExpression": "SET expires = :end ADD used :amount",
            "ConditionExpression": "attribute_not_exists(used) OR used <= :room",
            "ExpressionAttributeValues": {":amount": {"N": str(amount)}, ":room": {"N": str(limit - amount)},
                                          ":end": {"N": str(int(time.time()) + keep_days * DAY)}}}}

    def reserve(self, address: str, most: int) -> dict:
        """Sets aside the most this question could cost. All three limits pass together, or nothing is written.

        Without this, two questions arriving at the same moment could both see room for one.
        """
        keys = self.keys(address)
        if most > self.visitor_limit or most > self.month_limit:
            raise LimitReached("month")
        counters = [self._add(keys["minute"], 1, self.per_minute, 1),
                    self._add(keys["visitor"], most, self.visitor_limit, 2),
                    self._add(keys["month"], most, self.month_limit, 62)]
        self._all_or_nothing(counters, list(keys))
        return keys

    def allow_feedback(self, address: str, per_visitor: int, per_day: int) -> None:
        """Counts one piece of feedback, so nobody can flood the inbox. Separate from the money, so it never uses up questions."""
        _, day, who = self.keys(address)["visitor"].split("#")
        self._all_or_nothing([self._add(f"feedback#{day}#{who}", 1, per_visitor, 2), self._add(f"feedback#{day}", 1, per_day, 2)],
                             ["feedback", "feedback"])

    def _all_or_nothing(self, counters: list, names: list) -> None:
        for attempt in range(5):
            try:
                self.db.transact_write_items(TransactItems=counters)
                return
            except self.db.exceptions.TransactionCanceledException as error:
                reasons = [r.get("Code") for r in error.response.get("CancellationReasons", [])]
                for name, reason in zip(names, reasons):
                    if reason == "ConditionalCheckFailed":
                        raise LimitReached(name) from None
                # Everyone shares a counter, so two visitors can collide. Wait a moment and try again
                if "TransactionConflict" not in reasons or attempt == 4:
                    raise
                time.sleep(random.uniform(0.02, 0.08) * 2 ** attempt)   # noqa: S311  spreading out retries, not a secret

    def settle(self, keys: dict, reserved: int, cost: int) -> dict:
        """Swaps the amount set aside for the real cost. Returns what this visitor and everyone together have now spent."""
        spent = {}
        for name in ("month", "visitor"):
            item = self._update(
                TableName=self.table, Key={"id": {"S": keys[name]}}, UpdateExpression="ADD used :change",
                ExpressionAttributeValues={":change": {"N": str(cost - reserved)}}, ReturnValues="UPDATED_NEW")
            spent[name] = int(item["Attributes"]["used"]["N"])
        return spent

    def spent(self, address: str) -> dict:
        """What has been spent so far, for the meter on the page. Only reads, so looking never uses up anyone's allowance."""
        keys = self.keys(address)
        found = {name: self.db.get_item(TableName=self.table, Key={"id": {"S": keys[name]}}).get("Item", {}) for name in ("month", "visitor")}
        return {name: int(item.get("used", {"N": "0"})["N"]) for name, item in found.items()}

    def _update(self, **change) -> dict:
        """Changes one counter. If another question is changing it at that moment, waits and tries again.

        DynamoDB rejects the change without making it, so trying again can't count anything twice.
        """
        for attempt in range(5):
            try:
                return self.db.update_item(**change)
            except self.db.exceptions.TransactionConflictException:
                if attempt == 4:
                    raise
                time.sleep(random.uniform(0.02, 0.08) * 2 ** attempt)   # noqa: S311  spreading out retries, not a secret
        raise AssertionError("not reached")
