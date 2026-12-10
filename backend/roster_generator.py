
import calendar
from collections import defaultdict
from datetime import date

import models
from extensions import db


def generate_monthly_roster(year, month):

    total_days = calendar.monthrange(year, month)[1]
    month_start = date(year, month, 1)
    month_end = date(year, month, total_days)

    generated_count = 0
    coverage_gaps = []
    conflicts = []

    try:
        # --------------------------------------------------
        # 1. Load employees and assignments
        # --------------------------------------------------

        employees = {
            employee.id: employee
            for employee in models.Employee.query.all()
        }

        assigned_employees = defaultdict(set)

        for assignment in models.Assignment.query.all():
            assigned_employees[
                (assignment.brand_id, assignment.process_id)
            ].add(assignment.employee_id)

        # --------------------------------------------------
        # 2. Load operating rules
        # --------------------------------------------------

        operating_rules = models.OperatingRule.query.all()

        rules_by_key = {}

        for rule in operating_rules:
            rules_by_key[
                (rule.brand_id, rule.process_id, rule.weekday)
            ] = rule

        # --------------------------------------------------
        # 3. Load weekly offs
        # --------------------------------------------------

        weekly_offs = defaultdict(set)

        for off in models.EmployeeWeeklyOff.query.all():
            weekly_offs[off.employee_id].add(off.weekday)

        # --------------------------------------------------
        # 4. Load approved leaves
        # --------------------------------------------------

        approved_leaves = defaultdict(list)

        leaves = models.LeaveRequest.query.filter_by(
            status="approved"
        ).all()

        for leave in leaves:
            approved_leaves[leave.employee_id].append(
                (leave.start_date, leave.end_date)
            )

        # --------------------------------------------------
        # 5. Load public holidays
        # --------------------------------------------------

        holidays = defaultdict(set)

        holiday_records = models.Holiday.query.filter(
            models.Holiday.date >= month_start,
            models.Holiday.date <= month_end
        ).all()

        for holiday in holiday_records:
            holidays[holiday.date].add(holiday.brand_id)

        # --------------------------------------------------
        # 6. Load existing roster entries
        # --------------------------------------------------

        existing_entries = models.RosterEntry.query.filter(
            models.RosterEntry.roster_date >= month_start,
            models.RosterEntry.roster_date <= month_end
        ).all()

        working_by_process = defaultdict(set)
        unavailable_by_date = defaultdict(set)
        monthly_workload = defaultdict(int)

        existing_entry_keys = set()
        scheduled_brands_by_employee_date = defaultdict(set)

        # Detect duplicate exact entries and employees assigned
        # to different brands on the same date.
        exact_entry_counts = defaultdict(int)
        employee_brands_by_date = defaultdict(set)

        for entry in existing_entries:
            if entry.status == "working":
                exact_key = (
                    entry.employee_id,
                    entry.brand_id,
                    entry.process_id,
                    entry.roster_date
                )

                exact_entry_counts[exact_key] += 1

                employee_brands_by_date[
                    (entry.employee_id, entry.roster_date)
                ].add(entry.brand_id)

        duplicate_keys = {
            key for key, count in exact_entry_counts.items()
            if count > 1
        }

        conflicting_employee_dates = {
            key for key, brands in employee_brands_by_date.items()
            if len(brands) > 1
        }

        # --------------------------------------------------
        # 7. Validate existing roster entries
        # --------------------------------------------------

        for entry in existing_entries:

            if entry.status != "working":
                unavailable_by_date[entry.roster_date].add(
                    entry.employee_id
                )
                continue

            employee = employees.get(entry.employee_id)
            roster_date = entry.roster_date
            weekday = roster_date.weekday()

            reason = None

            exact_key = (
                entry.employee_id,
                entry.brand_id,
                entry.process_id,
                roster_date
            )

            employee_date_key = (
                entry.employee_id,
                roster_date
            )

            if exact_key in duplicate_keys:
                reason = "Duplicate working roster entries exist"

            elif employee_date_key in conflicting_employee_dates:
                reason = (
                    "Employee is scheduled for different brands "
                    "on the same date"
                )

            elif not employee or not employee.is_active:
                reason = "Employee is inactive or does not exist"

            elif entry.employee_id not in assigned_employees.get(
                (entry.brand_id, entry.process_id), set()
            ):
                reason = (
                    "Employee is not assigned to this brand and process"
                )

            elif weekday == 6:
                reason = "Working entry exists on Sunday"

            elif weekday in weekly_offs.get(entry.employee_id, set()):
                reason = "Employee is scheduled on their weekly off"

            else:
                on_leave = any(
                    start_date <= roster_date <= end_date
                    for start_date, end_date
                    in approved_leaves.get(entry.employee_id, [])
                )

                if on_leave:
                    reason = "Employee is scheduled during approved leave"

            rule = rules_by_key.get(
                (entry.brand_id, entry.process_id, weekday)
            )

            if reason is None and (
                not rule or not rule.is_working_day
            ):
                reason = (
                    "Process is not scheduled to operate on this day"
                )

            holiday_brands = holidays.get(roster_date, set())

            is_holiday = (
                None in holiday_brands
                or entry.brand_id in holiday_brands
            )

            if (
                reason is None
                and is_holiday
                and not rule.operates_on_holidays
            ):
                reason = (
                    "Process is closed on this public holiday"
                )

            if reason:
                conflicts.append({
                    "date": roster_date.isoformat(),
                    "employee_id": entry.employee_id,
                    "brand_id": entry.brand_id,
                    "process_id": entry.process_id,
                    "reason": reason
                })
                continue

            # Only valid existing entries count toward coverage.
            process_key = (
                roster_date,
                entry.brand_id,
                entry.process_id
            )

            working_by_process[process_key].add(entry.employee_id)

            scheduled_brands_by_employee_date[
                employee_date_key
            ].add(entry.brand_id)

            monthly_workload[entry.employee_id] += 1
            existing_entry_keys.add(exact_key)

        # --------------------------------------------------
        # 8. Generate the monthly roster
        # --------------------------------------------------

        for day in range(1, total_days + 1):

            roster_date = date(year, month, day)
            weekday = roster_date.weekday()

            # Sundays are non-working days.
            if weekday == 6:
                continue

            for rule in operating_rules:

                if rule.weekday != weekday:
                    continue

                if not rule.is_working_day:
                    continue

                brand_id = rule.brand_id
                process_id = rule.process_id
                required = max(0, rule.minimum_staff or 0)

                process_key = (
                    roster_date,
                    brand_id,
                    process_id
                )

                holiday_brands = holidays.get(roster_date, set())

                is_holiday = (
                    None in holiday_brands
                    or brand_id in holiday_brands
                )

                if is_holiday and not rule.operates_on_holidays:
                    continue

                covered_employee_ids = set(
                    working_by_process[process_key]
                )

                assigned_ids = assigned_employees.get(
                    (brand_id, process_id), set()
                )

                eligible_employees = []

                weekly_off_count = 0
                leave_count = 0
                unavailable_count = 0
                inactive_count = 0
                other_brand_count = 0

                # ------------------------------------------
                # Check employee eligibility
                # ------------------------------------------

                for employee_id in assigned_ids:

                    employee = employees.get(employee_id)

                    if not employee or not employee.is_active:
                        inactive_count += 1
                        continue

                    if employee_id in covered_employee_ids:
                        continue

                    if employee_id in unavailable_by_date[roster_date]:
                        unavailable_count += 1
                        continue

                    if weekday in weekly_offs.get(employee_id, set()):
                        weekly_off_count += 1
                        continue

                    on_leave = any(
                        start_date <= roster_date <= end_date
                        for start_date, end_date
                        in approved_leaves.get(employee_id, [])
                    )

                    if on_leave:
                        leave_count += 1
                        continue

                    already_scheduled_brands = (
                        scheduled_brands_by_employee_date[
                            (employee_id, roster_date)
                        ]
                    )

                    # An employee may handle multiple processes
                    # within the same brand, but is not automatically
                    # allocated to another brand on the same date.
                    if (
                        already_scheduled_brands
                        and brand_id not in already_scheduled_brands
                    ):
                        other_brand_count += 1
                        continue

                    eligible_employees.append(employee)

                # ------------------------------------------
                # Balance monthly workload
                # ------------------------------------------

                eligible_employees.sort(
                    key=lambda employee: (
                        monthly_workload[employee.id],
                        employee.id
                    )
                )

                employees_needed = max(
                    0,
                    required - len(covered_employee_ids)
                )

                selected_employees = eligible_employees[
                    :employees_needed
                ]

                # ------------------------------------------
                # Create roster entries
                # ------------------------------------------

                for employee in selected_employees:

                    entry_key = (
                        employee.id,
                        brand_id,
                        process_id,
                        roster_date
                    )

                    if entry_key in existing_entry_keys:
                        continue

                    roster_entry = models.RosterEntry(
                        employee_id=employee.id,
                        brand_id=brand_id,
                        process_id=process_id,
                        roster_date=roster_date,
                        status="working"
                    )

                    db.session.add(roster_entry)

                    existing_entry_keys.add(entry_key)
                    covered_employee_ids.add(employee.id)

                    scheduled_brands_by_employee_date[
                        (employee.id, roster_date)
                    ].add(brand_id)

                    monthly_workload[employee.id] += 1
                    generated_count += 1

                # ------------------------------------------
                # Check minimum staffing
                # ------------------------------------------

                final_coverage = len(covered_employee_ids)

                if final_coverage < required:

                    reasons = []

                    if not assigned_ids:
                        reasons.append(
                            "No employees assigned to this brand and process"
                        )

                    if weekly_off_count:
                        reasons.append(
                            f"{weekly_off_count} employee(s) on weekly off"
                        )

                    if leave_count:
                        reasons.append(
                            f"{leave_count} employee(s) on approved leave"
                        )

                    if unavailable_count:
                        reasons.append(
                            f"{unavailable_count} employee(s) unavailable"
                        )

                    if inactive_count:
                        reasons.append(
                            f"{inactive_count} inactive or missing employee(s)"
                        )

                    if other_brand_count:
                        reasons.append(
                            f"{other_brand_count} employee(s) already "
                            "scheduled for another brand"
                        )

                    if not reasons:
                        reasons.append(
                            "Insufficient eligible employees"
                        )

                    coverage_gaps.append({
                        "date": roster_date.isoformat(),
                        "brand_id": brand_id,
                        "process_id": process_id,
                        "required": required,
                        "available": final_coverage,
                        "eligible_before_scheduling": len(
                            eligible_employees
                        ),
                        "shortage": required - final_coverage,
                        "reason": "; ".join(reasons)
                    })

        # --------------------------------------------------
        # 9. Save generated roster
        # --------------------------------------------------

        db.session.commit()

        return {
            "message": "Roster generation completed",
            "generated_count": generated_count,
            "coverage_gaps": coverage_gaps,
            "conflicts": conflicts
        }

    except Exception:
        db.session.rollback()
        raise
