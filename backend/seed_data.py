
from app import app
from extensions import db
import models


# 30 fictional employees
employee_names = [
    "Aarav Sharma", "Vivaan Patel", "Aditya Joshi",
    "Arjun Deshmukh", "Ishaan Mehta", "Rohan Kulkarni",
    "Kabir Shah", "Reyansh Nair", "Atharv More",
    "Krishna Rao", "Saanvi Patil", "Ananya Desai",
    "Diya Shah", "Ira Kulkarni", "Myra Joshi",
    "Aadhya Mehta", "Riya Nair", "Kiara Rao",
    "Avni Sharma", "Sara Patel", "Dev Malhotra",
    "Neha Kapoor", "Rahul Verma", "Pooja Iyer",
    "Karan Singh", "Sneha Reddy", "Nikhil Jain",
    "Meera Pillai", "Siddharth Roy", "Tanvi Gupta"
]

pod_names = [
    "Alpha Pod",
    "Beta Pod",
    "Gamma Pod",
    "Delta Pod",
    "Omega Pod"
]

brand_names = [
    "UrbanNest", "GlowCart", "PureHarvest", "StyleStreet",
    "FitFuel", "HomeCraft", "PetPalace", "DailyDrobe",
    "FreshAura", "TechTrove", "NatureBasket", "LuxeLane",
    "SkinStory", "KitchenKing", "TrendHive", "WellnessWay",
    "CraftCorner", "BabyBloom", "TravelEase", "GadgetGrid",
    "NovaRetail", "PrimeLiving", "EcoEssentials",
    "FashionLoop", "SmartChoice"
]

process_names = [
    "Customer Support",
    "Abandoned Cart Conversions",
    "Non-Delivery Report",
    "Retention",
    "Order Management"
]


with app.app_context():

    print("Starting sample data creation...")

    # 1. Create pods
    pods = {}

    for name in pod_names:

        pod = models.Pod.query.filter_by(name=name).first()

        if not pod:
            pod = models.Pod(name=name)
            db.session.add(pod)
            db.session.flush()

        pods[name] = pod

    # 2. Create processes
    processes = {}

    for name in process_names:

        process = models.Process.query.filter_by(name=name).first()

        if not process:
            process = models.Process(name=name)
            db.session.add(process)
            db.session.flush()

        processes[name] = process

    # 3. Create brands
    brands = {}

    for name in brand_names:

        brand = models.Brand.query.filter_by(name=name).first()

        if not brand:
            brand = models.Brand(name=name)
            db.session.add(brand)
            db.session.flush()

        brands[name] = brand

    # 4. Create employees and distribute them across pods
    employees = []

    for index, name in enumerate(employee_names):

        employee_code = f"DS{index + 1:03d}"
        email = f"employee{index + 1}@example.com"

        employee = models.Employee.query.filter_by(
            employee_code=employee_code
        ).first()

        pod_name = pod_names[index // 6]

        if not employee:
            employee = models.Employee(
                name=name,
                email=email,
                employee_code=employee_code,
                pod_id=pods[pod_name].id,
                is_active=True
            )

            db.session.add(employee)
            db.session.flush()

        else:
            employee.pod_id = pods[pod_name].id
            employee.is_active = True

        employees.append(employee)

    # 5. Assign pod leads
    for index, pod_name in enumerate(pod_names):

        pod = pods[pod_name]

        if not pod.lead_employee_id:
            pod.lead_employee_id = employees[index * 6].id

    # 6. Assign 20 single-resource brands
    assignment_plan = []

    for index in range(20):

        brand = brands[brand_names[index]]
        employee = employees[index]

        process_name = process_names[index % 5]
        process = processes[process_name]

        assignment_plan.append(
            (employee, brand, process)
        )

    # 7. Assign five multi-resource brands

    multi_resource_plan = [
        (20, 20, 0, 1),  # Two employees, different processes
        (21, 22, 1, 2),
        (22, 23, 2, 2),  # Two employees share NDR
        (23, 24, 3, 0),
        (24, 25, 1, 0)
    ]

    for brand_index, emp1, proc1, proc2 in multi_resource_plan:

        brand = brands[brand_names[brand_index]]

        assignment_plan.append(
            (employees[emp1], brand, processes[process_names[proc1]])
        )

        assignment_plan.append(
            (employees[emp1 + 1], brand, processes[process_names[proc2]])
        )

    # 8. Save assignments without duplicates
    for employee, brand, process in assignment_plan:

        existing = models.Assignment.query.filter_by(
            employee_id=employee.id,
            brand_id=brand.id,
            process_id=process.id
        ).first()

        if not existing:
            db.session.add(
                models.Assignment(
                    employee_id=employee.id,
                    brand_id=brand.id,
                    process_id=process.id
                )
            )

    db.session.flush()

    # 9. Configure process-specific operating calendars
    working_days = {
        "Customer Support": [0, 1, 2, 3, 4, 5, 6],
        "Abandoned Cart Conversions": [0, 1, 2, 3, 4, 5],
        "Non-Delivery Report": [0, 1, 2, 3, 4],
        "Retention": [0, 1, 2, 3, 4, 5, 6],
        "Order Management": [0, 1, 2, 3, 4, 5]
    }

    # Get unique brand-process combinations
    combinations = set()

    for employee, brand, process in assignment_plan:
        combinations.add((brand.id, process.id))

    for brand_id, process_id in combinations:

        process = models.Process.query.get(process_id)

        for weekday in range(7):

            existing_rule = models.OperatingRule.query.filter_by(
                brand_id=brand_id,
                process_id=process_id,
                weekday=weekday
            ).first()

            if not existing_rule:

                is_working = weekday in working_days[process.name]

                db.session.add(
                    models.OperatingRule(
                        brand_id=brand_id,
                        process_id=process_id,
                        weekday=weekday,
                        is_working_day=is_working,
                        minimum_staff=1
                    )
                )

    # 10. Configure employee weekly offs
    for index, employee in enumerate(employees):

        weekday = index % 7

        existing_off = models.EmployeeWeeklyOff.query.filter_by(
            employee_id=employee.id,
            weekday=weekday
        ).first()

        if not existing_off:
            db.session.add(
                models.EmployeeWeeklyOff(
                    employee_id=employee.id,
                    weekday=weekday
                )
            )

    # Save everything
    db.session.commit()

    print("\nSAMPLE DATA CREATED SUCCESSFULLY!")
    print("Employees:", len(employees))
    print("Pods:", len(pods))
    print("Brands:", len(brands))
    print("Processes:", len(processes))
    print("Assignments:", len(assignment_plan))
    print("Operating rules:", len(combinations) * 7)

    print("\nExisting test data has been preserved.")
