CSRNET_SWITCH_COUNT = 40


WEIGHT_DENSITY = 1.0
WEIGHT_MOTION = 0.0
WEIGHT_WEAPON = 0.0



ZONE_AREA_SQM = 60.0


DENSITY_SAFE = 2.0       # <= this: comfortable
DENSITY_WARNING = 4.0    # <= this: busy but manageable
DENSITY_CRITICAL = 5.0   # <= this: critical (crowd flow failing); above: crowd turbulence


def density_score(count: int, zone_area_sqm: float = ZONE_AREA_SQM) -> float:
    """0-100, based on people/m^2 against real crowd-safety thresholds -
    NOT raw headcount. Same count means different risk in different spaces."""
    if zone_area_sqm <= 0:
        raise ValueError("zone_area_sqm must be a positive number - measure the actual monitored area")

    density = count / zone_area_sqm  # people per square metre - the real safety metric

    if density <= DENSITY_SAFE:
        return (density / DENSITY_SAFE) * 30
    elif density <= DENSITY_WARNING:
        span = DENSITY_WARNING - DENSITY_SAFE
        return 30 + ((density - DENSITY_SAFE) / span) * 30
    elif density <= DENSITY_CRITICAL:
        span = DENSITY_CRITICAL - DENSITY_WARNING
        return 60 + ((density - DENSITY_WARNING) / span) * 25
    else:
        over = density - DENSITY_CRITICAL
        return min(100.0, 85 + (over / (over + 3)) * 15)


def motion_score(motion_ratio: float = 1.0) -> float:
    """
    motion_ratio = current motion magnitude / rolling baseline. 1.0 = normal.
    STUB - always returns 0 until the optical-flow motion module is built.
    """
    if motion_ratio <= 1.2:
        return 0.0
    return min(100.0, (motion_ratio - 1.0) * 40)


def weapon_score(weapon_detected: bool = False, confidence: float = 0.0) -> float:
    """
    STUB - always returns 0 until the fine-tuned weapon YOLO model is wired in.
    Binary for now; could be graded by confidence later.
    """
    return 100.0 if weapon_detected else 0.0


def compute_risk(count: int, zone_area_sqm: float = ZONE_AREA_SQM, motion_ratio: float = 1.0,
                  weapon_detected: bool = False, weapon_confidence: float = 0.0):
    """Returns (risk_score: float 0-100, label: str, breakdown: dict)."""
    d = density_score(count, zone_area_sqm)
    m = motion_score(motion_ratio)
    w = weapon_score(weapon_detected, weapon_confidence)

    if weapon_detected:
        conf = weapon_confidence if weapon_confidence > 0 else 0.85
        risk = round(min(100.0, max(90.0, 90.0 + conf * 10.0)), 1)
        label = "Critical"
    else:
        risk = WEIGHT_DENSITY * d + WEIGHT_MOTION * m
        risk = round(min(100.0, max(0.0, risk)), 1)

        if risk <= 30:
            label = "Safe"
        elif risk <= 60:
            label = "Warning"
        elif risk <= 80:
            label = "High Risk"
        else:
            label = "Critical"

    breakdown = {
        "density_score": round(d, 1),
        "motion_score": round(m, 1),
        "weapon_score": round(w, 1),
        "people_per_sqm": round(count / zone_area_sqm, 2),
        "zone_area_sqm": zone_area_sqm,
    }
    return risk, label, breakdown


if __name__ == "__main__":
    
    print(f"Zone area = {ZONE_AREA_SQM} m^2")
    print(f"{'count':>6} {'ppl/m2':>7} {'risk':>7} {'label':>10}")
    for count in [1, 5, 25, 47, 60, 100, 180, 250]:
        risk, label, parts = compute_risk(count)
        print(f"{count:6d} {parts['people_per_sqm']:7.2f} {risk:7.1f} {label:>10}")

    
    print()
    print("Same count (180 people), three different room sizes:")
    for area in [30, 60, 150]:
        risk, label, parts = compute_risk(180, zone_area_sqm=area)
        print(f"  area={area:4d} m^2  ->  {parts['people_per_sqm']:.2f} people/m^2  "
              f"->  risk={risk:5.1f}%  ({label})")

    print()
    print("Same count (47), but with a weapon also detected:")
    risk, label, parts = compute_risk(47, weapon_detected=True)
    print(f"  risk={risk}  label={label}  breakdown={parts}")