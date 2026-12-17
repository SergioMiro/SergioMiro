"""Audit a single-line-per-order CSV export. No network, no writes."""
import csv
import argparse
from decimal import Decimal, InvalidOperation
from datetime import date
from collections import defaultdict
from pathlib import Path


def money(raw):
    value = Decimal(raw.strip().replace(",", "."))
    if not value.is_finite() or not 0 <= value <= 10**12 or value.as_tuple().exponent < -2:
        raise ValueError("Invalid amount")
    return int(value * 100)


def rub(cents):
    return f"{cents // 100:,}.{cents % 100:02d}".replace(",", " ").replace(".", ",") + " ₽"


def audit(rows, today):
    groups = defaultdict(list)
    for line, row in enumerate(rows, 2):
        key = (row.get("id") or "").strip()
        if not key:
            raise ValueError(f"Строка {line}: отсутствует ID")
        groups[key].append(row)
    issues = []
    for key, copies in groups.items():
        row = copies[0]
        if any(item != row for item in copies):
            issues.append((key, "Разные версии заказа. Сверить с источником."))
            continue
        if len(copies) > 1:
            issues.append((key, f"Повтор строки × {len(copies)}. Проверить перед отгрузкой."))
        try:
            qty = int(row["qty"])
            if qty < 1 or row["status"] not in {"open", "done"} or not row["product"].strip():
                raise ValueError
            due = date.fromisoformat(row["due"])
            expected = qty * money(row["unit_rub"])
            actual = money(row["total_rub"])
        except (InvalidOperation, ValueError, KeyError, TypeError, AttributeError):
            issues.append((key, "Некорректные данные. Проверить исходную строку."))
            continue
        if expected != actual:
            issues.append((key, f"В заказе {rub(actual)}, по расчёту {rub(expected)}. Сверить счёт."))
        if row["status"] == "open" and due < today:
            issues.append((key, f"Срок прошёл {due:%d.%m}. Уточнить статус отгрузки."))
    return len(groups), issues


def report(path, today):
    with path.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        columns = "id product qty unit_rub total_rub due status".split()
        if reader.fieldnames != columns:
            raise ValueError("Ожидаются столбцы: " + ", ".join(columns))
        count, issues = audit(reader, today)
    print(f"На {today:%d.%m.%Y} · Заказов {count} · Проверить {len(set(k for k, _ in issues))}")
    for key, note in issues:
        print(f"{key}  {note}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    parser.add_argument("--date", type=date.fromisoformat, default=date.today())
    args = parser.parse_args()
    report(args.csv, args.date)
