import os
from flask import Flask, jsonify, request
from flask_cors import CORS
from extensions import db
from datetime import datetime
import models
import roster_generator

app = Flask(__name__)
CORS(app)


# Database configuration
database_url = os.environ.get("DATABASE_URL")

if database_url:
    if database_url.startswith("postgres://"):
        database_url = database_url.replace(
            "postgres://", "postgresql+psycopg2://", 1
        )
    elif database_url.startswith("postgresql://"):
        database_url = database_url.replace(
            "postgresql://", "postgresql+psycopg2://", 1
        )

    app.config["SQLALCHEMY_DATABASE_URI"] = database_url
else:
    app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///roster.db"

app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

db.init_app(app)

with app.app_context():
    db.create_all()



# =========================
# COMMON VALIDATION
# =========================

def get_json_data():
    return request.get_json(silent=True) or {}


def parse_date(value):
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except (ValueError, TypeError):
        return None


def validate_working_entry(
    employee_id, brand_id, process_id, roster_date, exclude_id=None
):
    employee = db.session.get(models.Employee, employee_id)
    brand = db.session.get(models.Brand, brand_id)
    process = db.session.get(models.Process, process_id)

    if not employee or not employee.is_active:
        return "Employee not found or inactive"

    if not brand:
        return "Brand not found"

    if not process:
        return "Process not found"

    assignment = models.Assignment.query.filter_by(
        employee_id=employee_id,
        brand_id=brand_id,
        process_id=process_id
    ).first()

    if not assignment:
        return "Employee is not assigned to this brand and process"

    weekday = roster_date.weekday()

    if weekday == 6:
        return "Sundays are non-working days"

    weekly_off = models.EmployeeWeeklyOff.query.filter_by(
        employee_id=employee_id,
        weekday=weekday
    ).first()

    if weekly_off:
        return "Employee has a weekly off on this date"

    approved_leave = models.LeaveRequest.query.filter(
        models.LeaveRequest.employee_id == employee_id,
        models.LeaveRequest.status.ilike("approved"),
        models.LeaveRequest.start_date <= roster_date,
        models.LeaveRequest.end_date >= roster_date
    ).first()

    if approved_leave:
        return "Employee has approved leave on this date"

    operating_rule = models.OperatingRule.query.filter_by(
        brand_id=brand_id,
        process_id=process_id,
        weekday=weekday
    ).first()

    if not operating_rule:
        return "No operating rule found for this date"

    if not operating_rule.is_working_day:
        return "This process does not operate on this weekday"

    holidays = models.Holiday.query.filter_by(
        date=roster_date
    ).all()

    matching_holiday = any(
        holiday.brand_id is None or holiday.brand_id == brand_id
        for holiday in holidays
    )

    if matching_holiday and not operating_rule.operates_on_holidays:
        return "This process does not operate on this holiday"

    duplicate_query = models.RosterEntry.query.filter(
        models.RosterEntry.employee_id == employee_id,
        models.RosterEntry.roster_date == roster_date,
        models.RosterEntry.status == "working"
    )

    if exclude_id is not None:
        duplicate_query = duplicate_query.filter(
            models.RosterEntry.id != exclude_id
        )

    if duplicate_query.first():
        return "Employee already has another working roster entry on this date"

    return None


# =========================
# HOME
# =========================

@app.route("/")
def home():
    return jsonify({
        "message": "Smart Roster Management System API is running!"
    })


# =========================
# EMPLOYEE ROUTES
# =========================

@app.route("/employees", methods=["GET"])
def get_employees():
    employees = models.Employee.query.all()

    return jsonify([{
        "id": e.id,
        "name": e.name,
        "email": e.email,
        "employee_code": e.employee_code,
        "pod_id": e.pod_id,
        "is_active": e.is_active
    } for e in employees])


@app.route("/employees", methods=["POST"])
def add_employee():
    data = get_json_data()

    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip()
    employee_code = str(data.get("employee_code", "")).strip()

    if not name or not email or not employee_code:
        return jsonify({
            "message": "Name, email and employee code are required"
        }), 400

    if models.Employee.query.filter_by(email=email).first():
        return jsonify({"message": "Email already exists"}), 409

    if models.Employee.query.filter_by(
        employee_code=employee_code
    ).first():
        return jsonify({"message": "Employee code already exists"}), 409

    pod_id = data.get("pod_id")

    if pod_id not in (None, ""):
        try:
            pod_id = int(pod_id)
        except (ValueError, TypeError):
            return jsonify({"message": "Invalid pod ID"}), 400

        if not db.session.get(models.Pod, pod_id):
            return jsonify({"message": "Selected pod does not exist"}), 400
    else:
        pod_id = None

    employee = models.Employee(
        name=name,
        email=email,
        employee_code=employee_code,
        pod_id=pod_id
    )

    db.session.add(employee)
    db.session.commit()

    return jsonify({
        "message": "Employee added successfully!",
        "employee_id": employee.id
    }), 201


@app.route("/employees/<int:employee_id>", methods=["PUT"])
def update_employee(employee_id):
    employee = db.session.get(models.Employee, employee_id)

    if not employee:
        return jsonify({"message": "Employee not found"}), 404

    data = get_json_data()

    name = str(data.get("name", employee.name)).strip()
    email = str(data.get("email", employee.email)).strip()
    code = str(data.get("employee_code", employee.employee_code)).strip()

    if not name or not email or not code:
        return jsonify({"message": "Name, email and employee code are required"}), 400

    if models.Employee.query.filter(
        models.Employee.email == email,
        models.Employee.id != employee_id
    ).first():
        return jsonify({"message": "Email already exists"}), 409

    if models.Employee.query.filter(
        models.Employee.employee_code == code,
        models.Employee.id != employee_id
    ).first():
        return jsonify({"message": "Employee code already exists"}), 409

    pod_id = data.get("pod_id")

    if pod_id not in (None, ""):
        try:
            pod_id = int(pod_id)
        except (ValueError, TypeError):
            return jsonify({"message": "Invalid pod ID"}), 400

        if not db.session.get(models.Pod, pod_id):
            return jsonify({"message": "Selected pod does not exist"}), 400
    else:
        pod_id = None

    employee.name = name
    employee.email = email
    employee.employee_code = code
    employee.pod_id = pod_id

    db.session.commit()

    return jsonify({"message": "Employee updated successfully!"})


@app.route("/employees/<int:employee_id>/deactivate", methods=["PATCH"])
def deactivate_employee(employee_id):
    employee = db.session.get(models.Employee, employee_id)

    if not employee:
        return jsonify({"message": "Employee not found"}), 404

    if not employee.is_active:
        return jsonify({"message": "Employee is already inactive"}), 400

    employee.is_active = False
    db.session.commit()

    return jsonify({"message": "Employee deactivated successfully!"})


@app.route("/employees/<int:employee_id>/reactivate", methods=["PATCH"])
def reactivate_employee(employee_id):
    employee = db.session.get(models.Employee, employee_id)

    if not employee:
        return jsonify({"message": "Employee not found"}), 404

    if employee.is_active:
        return jsonify({"message": "Employee is already active"}), 400

    employee.is_active = True
    db.session.commit()

    return jsonify({"message": "Employee reactivated successfully!"})


# =========================
# POD ROUTES
# =========================

@app.route("/pods", methods=["POST"])
def add_pod():
    data = get_json_data()
    name = str(data.get("name", "")).strip()

    if not name:
        return jsonify({"message": "Pod name is required"}), 400

    if models.Pod.query.filter_by(name=name).first():
        return jsonify({"message": "Pod already exists"}), 409

    lead_id = data.get("lead_employee_id")

    if lead_id not in (None, ""):
        try:
            lead_id = int(lead_id)
        except (ValueError, TypeError):
            return jsonify({"message": "Invalid pod lead"}), 400

        lead = db.session.get(models.Employee, lead_id)

        if not lead or not lead.is_active:
            return jsonify({"message": "Pod lead not found or inactive"}), 400
    else:
        lead_id = None

    pod = models.Pod(name=name, lead_employee_id=lead_id)
    db.session.add(pod)
    db.session.commit()

    return jsonify({
        "message": "Pod created successfully!",
        "pod_id": pod.id
    }), 201


@app.route("/pods", methods=["GET"])
def get_pods():
    pods = models.Pod.query.all()

    return jsonify([{
        "id": p.id,
        "name": p.name,
        "lead_employee_id": p.lead_employee_id
    } for p in pods])


# =========================
# BRAND ROUTES
# =========================

@app.route("/brands", methods=["POST"])
def add_brand():
    data = get_json_data()
    name = str(data.get("name", "")).strip()

    if not name:
        return jsonify({"message": "Brand name is required"}), 400

    if models.Brand.query.filter_by(name=name).first():
        return jsonify({"message": "Brand already exists"}), 409

    brand = models.Brand(name=name)
    db.session.add(brand)
    db.session.commit()

    return jsonify({
        "message": "Brand added successfully!",
        "brand_id": brand.id
    }), 201


@app.route("/brands", methods=["GET"])
def get_brands():
    brands = models.Brand.query.all()

    return jsonify([{
        "id": b.id,
        "name": b.name
    } for b in brands])


# =========================
# PROCESS ROUTES
# =========================

@app.route("/processes", methods=["POST"])
def add_process():
    data = get_json_data()
    name = str(data.get("name", "")).strip()

    if not name:
        return jsonify({"message": "Process name is required"}), 400

    if models.Process.query.filter_by(name=name).first():
        return jsonify({"message": "Process already exists"}), 409

    process = models.Process(name=name)
    db.session.add(process)
    db.session.commit()

    return jsonify({
        "message": "Process added successfully!",
        "process_id": process.id
    }), 201


@app.route("/processes", methods=["GET"])
def get_processes():
    processes = models.Process.query.all()

    return jsonify([{
        "id": p.id,
        "name": p.name
    } for p in processes])


# =========================
# ASSIGNMENT ROUTES
# =========================

@app.route("/assignments", methods=["POST"])
def add_assignment():
    data = get_json_data()

    try:
        employee_id = int(data["employee_id"])
        brand_id = int(data["brand_id"])
        process_id = int(data["process_id"])
    except (KeyError, ValueError, TypeError):
        return jsonify({"message": "Valid employee, brand and process are required"}), 400

    employee = db.session.get(models.Employee, employee_id)
    brand = db.session.get(models.Brand, brand_id)
    process = db.session.get(models.Process, process_id)

    if not employee or not employee.is_active:
        return jsonify({"message": "Employee not found or inactive"}), 400

    if not brand:
        return jsonify({"message": "Brand not found"}), 400

    if not process:
        return jsonify({"message": "Process not found"}), 400

    existing = models.Assignment.query.filter_by(
        employee_id=employee_id,
        brand_id=brand_id,
        process_id=process_id
    ).first()

    if existing:
        return jsonify({"message": "This assignment already exists"}), 409

    assignment = models.Assignment(
        employee_id=employee_id,
        brand_id=brand_id,
        process_id=process_id
    )

    db.session.add(assignment)
    db.session.commit()

    return jsonify({
        "message": "Employee assigned successfully!",
        "assignment_id": assignment.id
    }), 201


@app.route("/assignments", methods=["GET"])
def get_assignments():
    assignments = models.Assignment.query.all()

    return jsonify([{
        "id": a.id,
        "employee_id": a.employee_id,
        "brand_id": a.brand_id,
        "process_id": a.process_id
    } for a in assignments])


@app.route("/assignments/<int:assignment_id>", methods=["PUT"])
def update_assignment(assignment_id):
    assignment = db.session.get(models.Assignment, assignment_id)

    if not assignment:
        return jsonify({"message": "Assignment not found"}), 404

    data = get_json_data()

    try:
        employee_id = int(data["employee_id"])
        brand_id = int(data["brand_id"])
        process_id = int(data["process_id"])
    except (KeyError, ValueError, TypeError):
        return jsonify({"message": "Valid employee, brand and process are required"}), 400

    employee = db.session.get(models.Employee, employee_id)
    brand = db.session.get(models.Brand, brand_id)
    process = db.session.get(models.Process, process_id)

    if not employee or not employee.is_active:
        return jsonify({"message": "Employee not found or inactive"}), 400

    if not brand or not process:
        return jsonify({"message": "Brand or process not found"}), 400

    duplicate = models.Assignment.query.filter(
        models.Assignment.employee_id == employee_id,
        models.Assignment.brand_id == brand_id,
        models.Assignment.process_id == process_id,
        models.Assignment.id != assignment_id
    ).first()

    if duplicate:
        return jsonify({"message": "This assignment already exists"}), 409

    assignment.employee_id = employee_id
    assignment.brand_id = brand_id
    assignment.process_id = process_id

    db.session.commit()

    return jsonify({"message": "Assignment updated successfully!"})


@app.route("/assignments/<int:assignment_id>", methods=["DELETE"])
def delete_assignment(assignment_id):
    assignment = db.session.get(models.Assignment, assignment_id)

    if not assignment:
        return jsonify({"message": "Assignment not found"}), 404

    db.session.delete(assignment)
    db.session.commit()

    return jsonify({"message": "Assignment deleted successfully!"})


# =========================
# WEEKLY OFF ROUTES
# =========================

@app.route("/weekly-offs", methods=["POST"])
def add_weekly_off():
    data = get_json_data()

    try:
        employee_id = int(data["employee_id"])
        weekday = int(data["weekday"])
    except (KeyError, ValueError, TypeError):
        return jsonify({"message": "Valid employee ID and weekday are required"}), 400

    employee = db.session.get(models.Employee, employee_id)

    if not employee:
        return jsonify({"message": "Employee not found"}), 404

    if weekday < 0 or weekday > 6:
        return jsonify({"message": "Weekday must be between 0 and 6"}), 400

    if weekday == 6:
        return jsonify({"message": "Sunday is already a non-working day"}), 400

    existing = models.EmployeeWeeklyOff.query.filter_by(
        employee_id=employee_id,
        weekday=weekday
    ).first()

    if existing:
        return jsonify({"message": "Weekly off already exists"}), 409

    weekly_off = models.EmployeeWeeklyOff(
        employee_id=employee_id,
        weekday=weekday
    )

    db.session.add(weekly_off)
    db.session.commit()

    return jsonify({
        "message": "Weekly off added successfully!",
        "weekly_off_id": weekly_off.id
    }), 201


@app.route("/weekly-offs", methods=["GET"])
def get_weekly_offs():
    offs = models.EmployeeWeeklyOff.query.all()

    return jsonify([{
        "id": o.id,
        "employee_id": o.employee_id,
        "weekday": o.weekday
    } for o in offs])


# =========================
# HOLIDAY ROUTES
# =========================

@app.route("/holidays", methods=["POST"])
def add_holiday():
    data = get_json_data()

    holiday_date = parse_date(data.get("date"))
    name = str(data.get("name", "")).strip()

    if not holiday_date or not name:
        return jsonify({"message": "Valid holiday date and name are required"}), 400

    brand_id = data.get("brand_id")

    if brand_id not in (None, ""):
        try:
            brand_id = int(brand_id)
        except (ValueError, TypeError):
            return jsonify({"message": "Invalid brand ID"}), 400

        if not db.session.get(models.Brand, brand_id):
            return jsonify({"message": "Brand not found"}), 404
    else:
        brand_id = None

    existing = models.Holiday.query.filter_by(
        date=holiday_date,
        brand_id=brand_id
    ).first()

    if existing:
        return jsonify({"message": "Holiday already exists"}), 409

    holiday = models.Holiday(
        date=holiday_date,
        name=name,
        brand_id=brand_id
    )

    db.session.add(holiday)
    db.session.commit()

    return jsonify({
        "message": "Holiday added successfully!",
        "holiday_id": holiday.id
    }), 201


@app.route("/holidays", methods=["GET"])
def get_holidays():
    holidays = models.Holiday.query.all()

    return jsonify([{
        "id": h.id,
        "date": h.date.strftime("%Y-%m-%d"),
        "name": h.name,
        "brand_id": h.brand_id
    } for h in holidays])


# =========================
# LEAVE ROUTES
# =========================

@app.route("/leaves", methods=["POST"])
def add_leave():
    data = get_json_data()

    try:
        employee_id = int(data["employee_id"])
    except (KeyError, ValueError, TypeError):
        return jsonify({"message": "Valid employee ID is required"}), 400

    employee = db.session.get(models.Employee, employee_id)

    if not employee:
        return jsonify({"message": "Employee not found"}), 404

    start_date = parse_date(data.get("start_date"))
    end_date = parse_date(data.get("end_date"))
    leave_type = str(data.get("leave_type", "")).strip()
    status = str(data.get("status", "pending")).strip().lower()

    if not start_date or not end_date or not leave_type:
        return jsonify({"message": "Valid leave dates and leave type are required"}), 400

    if end_date < start_date:
        return jsonify({"message": "End date cannot be before start date"}), 400

    if status not in ("pending", "approved", "rejected"):
        return jsonify({"message": "Invalid leave status"}), 400

    leave = models.LeaveRequest(
        employee_id=employee_id,
        start_date=start_date,
        end_date=end_date,
        leave_type=leave_type,
        status=status
    )

    db.session.add(leave)
    db.session.commit()

    return jsonify({
        "message": "Leave request added successfully!",
        "leave_id": leave.id
    }), 201


@app.route("/leaves", methods=["GET"])
def get_leaves():
    leaves = models.LeaveRequest.query.all()

    return jsonify([{
        "id": l.id,
        "employee_id": l.employee_id,
        "start_date": l.start_date.strftime("%Y-%m-%d"),
        "end_date": l.end_date.strftime("%Y-%m-%d"),
        "leave_type": l.leave_type,
        "status": l.status
    } for l in leaves])


# =========================
# OPERATING RULE ROUTES
# =========================

@app.route("/operating-rules", methods=["POST"])
def add_operating_rule():
    data = get_json_data()

    try:
        brand_id = int(data["brand_id"])
        process_id = int(data["process_id"])
        weekday = int(data["weekday"])
        minimum_staff = int(data["minimum_staff"])
    except (KeyError, ValueError, TypeError):
        return jsonify({"message": "Valid brand, process, weekday and staffing values are required"}), 400

    brand = db.session.get(models.Brand, brand_id)
    process = db.session.get(models.Process, process_id)

    if not brand or not process:
        return jsonify({"message": "Brand or process not found"}), 404

    if weekday < 0 or weekday > 6:
        return jsonify({"message": "Weekday must be between 0 and 6"}), 400

    if minimum_staff < 0:
        return jsonify({"message": "Minimum staff cannot be negative"}), 400

    is_working_day = data.get("is_working_day")

    if not isinstance(is_working_day, bool):
        return jsonify({"message": "is_working_day must be true or false"}), 400

    operates_on_holidays = data.get("operates_on_holidays", False)

    if not isinstance(operates_on_holidays, bool):
        return jsonify({"message": "operates_on_holidays must be true or false"}), 400

    existing = models.OperatingRule.query.filter_by(
        brand_id=brand_id,
        process_id=process_id,
        weekday=weekday
    ).first()

    if existing:
        return jsonify({"message": "An operating rule already exists for this process and weekday"}), 409

    rule = models.OperatingRule(
        brand_id=brand_id,
        process_id=process_id,
        weekday=weekday,
        is_working_day=is_working_day,
        minimum_staff=minimum_staff,
        operates_on_holidays=operates_on_holidays
    )

    db.session.add(rule)
    db.session.commit()

    return jsonify({
        "message": "Operating rule added successfully!",
        "rule_id": rule.id
    }), 201


@app.route("/operating-rules", methods=["GET"])
def get_operating_rules():
    rules = models.OperatingRule.query.all()

    return jsonify([{
        "id": r.id,
        "brand_id": r.brand_id,
        "process_id": r.process_id,
        "weekday": r.weekday,
        "is_working_day": r.is_working_day,
        "minimum_staff": r.minimum_staff,
        "operates_on_holidays": r.operates_on_holidays
    } for r in rules])


# =========================
# ROSTER ROUTES
# =========================

@app.route("/roster", methods=["POST"])
def add_roster_entry():
    data = get_json_data()

    try:
        employee_id = int(data["employee_id"])
        brand_id = int(data["brand_id"])
        process_id = int(data["process_id"])
    except (KeyError, ValueError, TypeError):
        return jsonify({"error": "Valid employee, brand and process are required"}), 400

    roster_date = parse_date(data.get("roster_date"))

    if not roster_date:
        return jsonify({"error": "Valid roster date is required in YYYY-MM-DD format"}), 400

    status = str(data.get("status", "working")).lower()

    if status != "working":
        return jsonify({"error": "Only valid working entries can be added manually"}), 400

    error = validate_working_entry(
        employee_id, brand_id, process_id, roster_date
    )

    if error:
        return jsonify({"error": "Conflict: " + error}), 409

    entry = models.RosterEntry(
        employee_id=employee_id,
        brand_id=brand_id,
        process_id=process_id,
        roster_date=roster_date,
        status="working"
    )

    db.session.add(entry)
    db.session.commit()

    return jsonify({
        "message": "Roster entry created successfully!",
        "roster_id": entry.id
    }), 201


@app.route("/roster", methods=["GET"])
def get_roster():
    entries = models.RosterEntry.query.all()

    return jsonify([{
        "id": e.id,
        "employee_id": e.employee_id,
        "brand_id": e.brand_id,
        "process_id": e.process_id,
        "roster_date": e.roster_date.strftime("%Y-%m-%d"),
        "status": e.status
    } for e in entries])


@app.route("/roster/<int:roster_id>", methods=["PUT"])
def update_roster_entry(roster_id):
    data = get_json_data()

    entry = db.session.get(models.RosterEntry, roster_id)

    if not entry:
        return jsonify({"error": "Roster entry not found"}), 404

    try:
        employee_id = int(data.get("employee_id", entry.employee_id))
        brand_id = int(data.get("brand_id", entry.brand_id))
        process_id = int(data.get("process_id", entry.process_id))
    except (ValueError, TypeError):
        return jsonify({"error": "Invalid employee, brand or process"}), 400

    roster_date = parse_date(
        data.get("roster_date", entry.roster_date.strftime("%Y-%m-%d"))
    )

    if not roster_date:
        return jsonify({"error": "Invalid roster date"}), 400

    status = str(data.get("status", entry.status)).lower()

    if status != "working":
        return jsonify({"error": "Roster status must be working"}), 400

    error = validate_working_entry(
        employee_id,
        brand_id,
        process_id,
        roster_date,
        exclude_id=roster_id
    )

    if error:
        return jsonify({"error": "Conflict: " + error}), 409

    same_schedule = (
        entry.brand_id == brand_id
        and entry.process_id == process_id
        and entry.roster_date == roster_date
        and entry.employee_id == employee_id
    )

    if entry.status == "working" and not same_schedule:
        old_rule = models.OperatingRule.query.filter_by(
            brand_id=entry.brand_id,
            process_id=entry.process_id,
            weekday=entry.roster_date.weekday()
        ).first()

        if old_rule:
            remaining_staff = models.RosterEntry.query.filter(
                models.RosterEntry.brand_id == entry.brand_id,
                models.RosterEntry.process_id == entry.process_id,
                models.RosterEntry.roster_date == entry.roster_date,
                models.RosterEntry.status == "working",
                models.RosterEntry.id != roster_id
            ).count()

            if remaining_staff < old_rule.minimum_staff:
                return jsonify({
                    "error": "Change would reduce the original process below minimum staffing"
                }), 409

    entry.employee_id = employee_id
    entry.brand_id = brand_id
    entry.process_id = process_id
    entry.roster_date = roster_date
    entry.status = status

    db.session.commit()

    return jsonify({
        "message": "Roster entry updated successfully!",
        "roster_id": entry.id
    })


# =========================
# GENERATE MONTHLY ROSTER
# =========================

@app.route("/roster/generate", methods=["POST"])
def generate_roster():
    data = get_json_data()
    month_value = data.get("month", "")

    try:
        if (
            not isinstance(month_value, str)
            or len(month_value) != 7
            or month_value[4] != "-"
        ):
            raise ValueError

        year, month = map(int, month_value.split("-"))

        if month < 1 or month > 12:
            raise ValueError

        result = roster_generator.generate_monthly_roster(year, month)

        return jsonify({
            "message": "Roster generation completed",
            "month": month_value,
            "generated_count": result["generated_count"],
            "coverage_gaps": result.get("coverage_gaps", []),
            "conflicts": result.get("conflicts", [])
        }), 200

    except ValueError:
        return jsonify({
            "error": "Invalid month. Use YYYY-MM format, e.g. 2026-12"
        }), 400


# =========================
# RUN APPLICATION
# =========================

if __name__ == "__main__":
    with app.app_context():
        db.create_all()

    app.run(debug=True)
