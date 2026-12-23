"""Reconcile a settled batch of payment, inventory and analytics events."""
from collections import defaultdict
from dataclasses import dataclass
import json
from pathlib import Path
import sys

STAGES = ("paid", "granted", "tracked")


@dataclass(frozen=True)
class Event:
    event_id: str
    order: str
    player: str
    stage: str
    coins: int

    def __post_init__(self):
        if not all(isinstance(s, str) and s.strip() for s in
                   (self.event_id, self.order, self.player)):
            raise ValueError("empty or invalid identifier")
        if self.stage not in STAGES:
            raise ValueError("unknown stage")
        if type(self.coins) is not int or self.coins <= 0:
            raise ValueError("expected a positive integer coin count")


def audit(events):
    """Ignore transport retries. Report business duplicates separately."""
    seen = {}
    orders = defaultdict(lambda: defaultdict(list))
    for event in events:
        previous = seen.get(event.event_id)
        if previous is not None:
            if previous != event:
                raise ValueError(f"conflicting event ID: {event.event_id}")
            continue
        seen[event.event_id] = event
        orders[event.order][event.stage].append(event)

    issues = {}
    for order, stages in sorted(orders.items()):
        errors = []
        for stage in STAGES:
            count = len(stages[stage])
            if count != 1:
                errors.append(f"{stage}: expected 1, found {count}")
        if len(stages["paid"]) == 1:
            payment = stages["paid"][0]
            for stage in ("granted", "tracked"):
                for event in sorted(stages[stage], key=lambda e: e.event_id):
                    if event.player != payment.player:
                        errors.append(f"{event.event_id}: wrong player")
                    if event.coins != payment.coins:
                        errors.append(f"{event.event_id}: expected {payment.coins} coins, got {event.coins}")
        if errors:
            issues[order] = errors
    return issues


def main(path):
    try:
        rows = json.loads(Path(path).read_text(encoding="utf-8"))
        if not isinstance(rows, list) or not rows:
            raise ValueError("expected a nonempty JSON array")
        issues = audit(Event(**row) for row in rows)
    except (TypeError, ValueError, OSError) as error:
        print(f"Invalid batch: {error}", file=sys.stderr)
        return 2
    print(json.dumps(issues, indent=2))
    return int(bool(issues))


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "sample.json"))
