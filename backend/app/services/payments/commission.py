from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP

from swiftpy import ValidationError

_HUNDRED = Decimal("100")
_TWO_DP = Decimal("0.01")
_ONE_UNIT = Decimal("1")


@dataclass(frozen=True, slots=True)
class CommissionSplit:
    """Exact minor-unit split between platform fee and author earnings."""

    gross_amount_minor: int
    platform_fee_minor: int
    author_net_minor: int
    platform_commission_percent: Decimal
    author_commission_percent: Decimal


def normalize_commission_percent(
    platform_commission_percent: Decimal | float | int | str,
) -> tuple[Decimal, Decimal]:
    """Validate [0, 100] platform percent and return quantized (platform%, author%)."""
    try:
        platform_pct = Decimal(str(platform_commission_percent)).quantize(
            _TWO_DP, rounding=ROUND_HALF_UP
        )
    except Exception as exc:
        raise ValidationError(
            {"platform_commission_percent": ["Commission percentage must be numeric."]}
        ) from exc

    if platform_pct < Decimal("0") or platform_pct > _HUNDRED:
        raise ValidationError(
            {
                "platform_commission_percent": [
                    "Platform commission percentage must be between 0 and 100."
                ]
            }
        )

    author_pct = (_HUNDRED - platform_pct).quantize(_TWO_DP, rounding=ROUND_HALF_UP)
    return platform_pct, author_pct


def calculate_commission_split(
    gross_amount_minor: int,
    platform_commission_percent: Decimal | float | int | str,
) -> CommissionSplit:
    """Compute exact minor-unit fee & net revenue with zero rounding drift."""
    gross = int(gross_amount_minor)
    if gross < 0:
        raise ValidationError(
            {"gross_amount_minor": ["Amount cannot be negative."]}
        )

    platform_pct, author_pct = normalize_commission_percent(platform_commission_percent)
    platform_fee_minor = int(
        (Decimal(gross) * platform_pct / _HUNDRED).quantize(
            _ONE_UNIT, rounding=ROUND_HALF_UP
        )
    )
    author_net_minor = gross - platform_fee_minor
    return CommissionSplit(
        gross_amount_minor=gross,
        platform_fee_minor=platform_fee_minor,
        author_net_minor=author_net_minor,
        platform_commission_percent=platform_pct,
        author_commission_percent=author_pct,
    )
