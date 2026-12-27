"""Persistence helpers for cleaning work shifts."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from sqlalchemy import delete, desc, insert, select, update
from sqlalchemy.orm import Session

from app.sqlalchemy_tables import cleaning_shifts, weekly_payments


SHIFT_UPDATE_FIELDS = {
    "date",
    "start",
    "end",
    "break_min",
    "address",
    "rate",
    "note",
}
MONEY_QUANTUM = Decimal("0.01")


def _serialize_time(value: Any) -> str:
    if isinstance(value, datetime):
        return value.isoformat()
    return str(value)


def _parse_date(value: str) -> str:
    try:
        return datetime.strptime(value, "%Y-%m-%d").date().isoformat()
    except (TypeError, ValueError) as error:
        raise ValueError("date must use YYYY-MM-DD") from error


def _parse_week_start(value: str) -> str:
    parsed = datetime.strptime(_parse_date(value), "%Y-%m-%d").date()
    if parsed.weekday() != 0:
        raise ValueError("week_start must be a Monday")
    return parsed.isoformat()


def _parse_clock(value: str, field_name: str) -> datetime:
    try:
        return datetime.strptime(value, "%H:%M")
    except (TypeError, ValueError) as error:
        raise ValueError(f"{field_name} must use HH:MM") from error


def calculate_shift(values: dict[str, Any]) -> dict[str, Any]:
    """Normalize input and calculate hours and gross income server-side."""

    work_date = _parse_date(str(values["date"]).strip())
    start_text = str(values["start"]).strip()
    end_text = str(values["end"]).strip()
    start_time = _parse_clock(start_text, "start")
    end_time = _parse_clock(end_text, "end")
    if end_time <= start_time:
        end_time += timedelta(days=1)

    break_minutes = int(values.get("break_min") or 0)
    if break_minutes < 0:
        raise ValueError("break_min must not be negative")

    total_minutes = int((end_time - start_time).total_seconds() // 60)
    if break_minutes >= total_minutes:
        raise ValueError("break_min must be shorter than the shift")

    address = str(values["address"]).strip()
    if not address:
        raise ValueError("address must not be blank")

    rate = Decimal(str(values["rate"])).quantize(MONEY_QUANTUM, rounding=ROUND_HALF_UP)
    if rate < 0:
        raise ValueError("rate must not be negative")

    worked_hours = (Decimal(total_minutes - break_minutes) / Decimal(60)).quantize(
        MONEY_QUANTUM,
        rounding=ROUND_HALF_UP,
    )
    gross_amount = (worked_hours * rate).quantize(MONEY_QUANTUM, rounding=ROUND_HALF_UP)
    note = str(values.get("note") or "").strip() or None

    return {
        "work_date": work_date,
        "start_time": start_text,
        "end_time": end_text,
        "break_minutes": break_minutes,
        "address": address,
        "hourly_rate": rate,
        "worked_hours": worked_hours,
        "gross_amount": gross_amount,
        "note": note,
    }


def _row_to_shift(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "date": row["work_date"],
        "start": row["start_time"],
        "end": row["end_time"],
        "break_min": row["break_minutes"],
        "address": row["address"],
        "rate": float(row["hourly_rate"]),
        "hours": float(row["worked_hours"]),
        "amount": float(row["gross_amount"]),
        "note": row["note"],
        "created_at": _serialize_time(row["created_at"]),
        "updated_at": _serialize_time(row["updated_at"]),
    }


def get_shift(session: Session, shift_id: int) -> dict[str, Any] | None:
    row = session.execute(
        select(cleaning_shifts).where(cleaning_shifts.c.id == shift_id)
    ).mappings().first()
    return _row_to_shift(dict(row)) if row else None


def list_shifts(
    session: Session,
    from_date: str | None = None,
    to_date: str | None = None,
) -> dict[str, Any]:
    query = select(cleaning_shifts)
    if from_date:
        query = query.where(cleaning_shifts.c.work_date >= _parse_date(from_date))
    if to_date:
        query = query.where(cleaning_shifts.c.work_date <= _parse_date(to_date))
    rows = session.execute(
        query.order_by(desc(cleaning_shifts.c.work_date), desc(cleaning_shifts.c.start_time), desc(cleaning_shifts.c.id))
    ).mappings().all()
    shifts = [_row_to_shift(dict(row)) for row in rows]
    return {"total": len(shifts), "shifts": shifts}


def create_shift(session: Session, values: dict[str, Any]) -> dict[str, Any]:
    normalized = calculate_shift(values)
    result = session.execute(insert(cleaning_shifts).values(**normalized))
    session.commit()
    return get_shift(session, int(result.inserted_primary_key[0]))


def update_shift(session: Session, shift_id: int, values: dict[str, Any]) -> dict[str, Any] | None:
    existing = get_shift(session, shift_id)
    if existing is None:
        return None
    merged = {key: existing[key] for key in SHIFT_UPDATE_FIELDS}
    merged.update({
        key: value
        for key, value in values.items()
        if key in SHIFT_UPDATE_FIELDS and (value is not None or key == "note")
    })
    normalized = calculate_shift(merged)
    normalized["updated_at"] = datetime.now(UTC)
    session.execute(
        update(cleaning_shifts).where(cleaning_shifts.c.id == shift_id).values(**normalized)
    )
    session.commit()
    return get_shift(session, shift_id)


def delete_shift(session: Session, shift_id: int) -> bool:
    result = session.execute(delete(cleaning_shifts).where(cleaning_shifts.c.id == shift_id))
    if result.rowcount == 0:
        session.rollback()
        return False
    session.commit()
    return True


def _row_to_weekly_payment(row: dict[str, Any]) -> dict[str, Any]:
    week_start = str(row["week_start"])
    week_end = (
        datetime.strptime(week_start, "%Y-%m-%d").date() + timedelta(days=6)
    ).isoformat()
    return {
        "id": row["id"],
        "week_start": week_start,
        "week_end": week_end,
        "received_amount": float(row["received_amount"]),
        "paid_at": str(row["paid_at"]),
        "payment_method": row["payment_method"],
        "note": row["note"],
        "created_at": _serialize_time(row["created_at"]),
        "updated_at": _serialize_time(row["updated_at"]),
    }


def get_weekly_payment(session: Session, week_start: str) -> dict[str, Any] | None:
    normalized_week = _parse_week_start(week_start)
    row = session.execute(
        select(weekly_payments).where(weekly_payments.c.week_start == normalized_week)
    ).mappings().first()
    return _row_to_weekly_payment(dict(row)) if row else None


def list_weekly_payments(session: Session) -> dict[str, Any]:
    rows = session.execute(
        select(weekly_payments).order_by(desc(weekly_payments.c.week_start))
    ).mappings().all()
    payments = [_row_to_weekly_payment(dict(row)) for row in rows]
    return {"total": len(payments), "payments": payments}


def upsert_weekly_payment(
    session: Session,
    week_start: str,
    values: dict[str, Any],
) -> dict[str, Any]:
    normalized_week = _parse_week_start(week_start)
    paid_at = _parse_date(str(values["paid_at"]).strip())
    received_amount = Decimal(str(values["received_amount"])).quantize(
        MONEY_QUANTUM,
        rounding=ROUND_HALF_UP,
    )
    if received_amount < 0:
        raise ValueError("received_amount must not be negative")
    payment_method = str(values.get("payment_method") or "").strip() or None
    note = str(values.get("note") or "").strip() or None
    normalized = {
        "week_start": normalized_week,
        "received_amount": received_amount,
        "paid_at": paid_at,
        "payment_method": payment_method,
        "note": note,
        "updated_at": datetime.now(UTC),
    }
    existing = get_weekly_payment(session, normalized_week)
    if existing:
        session.execute(
            update(weekly_payments)
            .where(weekly_payments.c.week_start == normalized_week)
            .values(**normalized)
        )
    else:
        session.execute(insert(weekly_payments).values(**normalized))
    session.commit()
    return get_weekly_payment(session, normalized_week)


def delete_weekly_payment(session: Session, week_start: str) -> bool:
    normalized_week = _parse_week_start(week_start)
    result = session.execute(
        delete(weekly_payments).where(weekly_payments.c.week_start == normalized_week)
    )
    if result.rowcount == 0:
        session.rollback()
        return False
    session.commit()
    return True
