
from extensions import db
from datetime import datetime


# 1. Employee details
class Employee(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    employee_code = db.Column(db.String(20), unique=True, nullable=False)
    pod_id = db.Column(db.Integer, db.ForeignKey("pod.id"))
    is_active = db.Column(db.Boolean, default=True)


# 2. Pods / Teams
class Pod(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), unique=True, nullable=False)
    lead_employee_id = db.Column(
        db.Integer, db.ForeignKey("employee.id"), nullable=True
    )


# 3. Brands
class Brand(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), unique=True, nullable=False)


# 4. Processes
class Process(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False, unique=True)


# 5. Employee assignments
class Assignment(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    employee_id = db.Column(db.Integer, db.ForeignKey("employee.id"), nullable=False)
    brand_id = db.Column(db.Integer, db.ForeignKey("brand.id"), nullable=False)
    process_id = db.Column(db.Integer, db.ForeignKey("process.id"), nullable=False)


# 6. Operating rules for each brand and process

class OperatingRule(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    brand_id = db.Column(db.Integer, db.ForeignKey("brand.id"), nullable=False)
    process_id = db.Column(db.Integer, db.ForeignKey("process.id"), nullable=False)
    weekday = db.Column(db.Integer, nullable=False)  # Monday=0, Sunday=6
    is_working_day = db.Column(db.Boolean, default=True)
    minimum_staff = db.Column(db.Integer, default=1)

    # Whether this process operates on public holidays
    operates_on_holidays = db.Column(db.Boolean, default=False, nullable=False)



# 7. Employee weekly offs
class EmployeeWeeklyOff(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    employee_id = db.Column(db.Integer, db.ForeignKey("employee.id"), nullable=False)
    weekday = db.Column(db.Integer, nullable=False)


# 8. Holidays
class Holiday(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    date = db.Column(db.Date, nullable=False)
    name = db.Column(db.String(100), nullable=False)
    brand_id = db.Column(db.Integer, db.ForeignKey("brand.id"), nullable=True)


# 9. Employee leave records
class LeaveRequest(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    employee_id = db.Column(db.Integer, db.ForeignKey("employee.id"), nullable=False)
    start_date = db.Column(db.Date, nullable=False)
    end_date = db.Column(db.Date, nullable=False)
    leave_type = db.Column(db.String(30), nullable=False)
    status = db.Column(db.String(20), default="pending")


# 10. Roster entries
class RosterEntry(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    employee_id = db.Column(db.Integer, db.ForeignKey("employee.id"), nullable=False)
    brand_id = db.Column(db.Integer, db.ForeignKey("brand.id"), nullable=False)
    process_id = db.Column(db.Integer, db.ForeignKey("process.id"), nullable=False)
    roster_date = db.Column(db.Date, nullable=False)
    status = db.Column(db.String(30), nullable=False, default="working")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
