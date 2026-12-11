# Smart Roster Management System

## Project Overview

The Smart Roster Management System is a web-based application developed to simplify employee scheduling and workforce management.

It helps operations managers manage employees, brands, pods, processes, assignments, employee availability, and monthly rosters through a centralized system.

The system aims to improve roster accuracy, maintain staffing coverage, and identify scheduling conflicts.

## Technologies Used

**Backend**
- Python
- Flask
- Flask-SQLAlchemy
- SQLite

**Frontend**
- React.js
- Vite
- JavaScript
- CSS

## Key Features

- Employee management: Add, edit, deactivate, and reactivate employees.
- Brand, pod, and process management.
- Employee-to-brand and process assignments.
- Weekly-off management.
- Public holiday management.
- Employee leave records.
- Brand- and process-specific operating rules.
- Monthly roster generation.
- Roster filtering by pod, brand, process, and employee.
- Manual roster updates with validation.
- Staffing coverage gap and scheduling conflict detection.

## Project Structure

```text
Smart-Roster-Management-System/
│
├── backend/
│   ├── app.py
│   ├── roster_generator.py
│   └── other backend files
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── other frontend files
│
├── README.md
└── .gitignore
```

## Installation and Setup

### Prerequisites

- Python 3
- Node.js and npm
- Visual Studio Code

### 1. Clone the Repository

```bash
git clone https://github.com/arya1606/Smart-Roster-Management-System.git
cd Smart-Roster-Management-System
```

### 2. Set Up the Backend

```bash
cd backend
python -m venv venv
```

Activate the virtual environment:

**Windows:**

```bash
venv\Scripts\activate
```

Install the required packages:

```bash
pip install Flask Flask-Cors Flask-SQLAlchemy
```

Start the backend:

```bash
python app.py
```

The backend runs at:

`http://127.0.0.1:5000`

### 3. Set Up the Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the frontend URL displayed in the terminal, usually:

`http://localhost:5173`

## Sample Data

The project database contains sample records to demonstrate roster management.

The current development database includes:

- 33 employees
- 6 pods
- 26 brands
- 5 processes
- Employee assignments
- Weekly-off records
- Holiday records
- Leave records
- Operating rules

The database is maintained locally and is not included in the GitHub repository.

## Scheduling Approach

The roster generator considers the following factors:

1. Employee-to-brand and process assignments.
2. Employee availability and active status.
3. Weekly-off schedules.
4. Approved leave records.
5. Public holidays and operating rules.
6. Minimum staffing requirements.
7. Existing roster entries.
8. Workload distribution among eligible employees.

The system checks whether assigned employees are eligible to work on a particular date before generating roster entries.

It also identifies staffing coverage gaps and scheduling conflicts instead of silently treating invalid assignments as valid coverage.

## Design Decisions and Reasoning

### 1. Employee and Assignment Management

Employee assignments are maintained separately from employee records. This allows managers to update employee allocations without changing application code.

### 2. Brand and Process-Based Scheduling

Operating rules are maintained for individual brand and process combinations. This supports different working days and staffing requirements for different processes.

### 3. Employee Availability

Weekly offs, approved leave, and public holidays are considered during roster validation and generation to reduce invalid scheduling.

### 4. Staffing Coverage

Minimum staffing requirements are used to identify whether a process has sufficient employee coverage on a particular working day.

### 5. Conflict Detection

The system checks for issues such as duplicate roster entries, unavailable employees, assignment mismatches, weekly-off violations, leave conflicts, and insufficient staffing.

### 6. Multiple Assignments

Employees can be assigned to multiple processes within the same brand. The system also prevents an employee from being scheduled across different brands on the same date.

### 7. Manual Roster Updates

Managers can manually add or edit working roster entries. Validation checks are applied before accepting the changes.

### 8. Handling Unavailable Employees

If an assigned employee becomes unavailable, the system identifies the resulting coverage gap. This helps managers review the issue and make an appropriate staffing decision.

## Current Limitations

- Sunday roster generation is not currently supported.
- Comp-off management is not implemented.
- Employee scheduling preferences are not implemented.
- Automatic backup employee recommendations are not implemented.
- Calendar and availability records have limited editing functionality.

These features can be considered for future improvements.

## Future Enhancements

- Sunday scheduling support.
- Comp-off management.
- Employee preference-based scheduling.
- Backup resource recommendations.
- Enhanced calendar management.
- Deployment to a cloud platform.
## Live Deployment

- Frontend: https://smart-roster-frontend.vercel.app
- Backend: https://smart-roster-management-system-uv9a.onrender.com

## GitHub Repository

https://github.com/arya1606/Smart-Roster-Management-System
## Conclusion

The Smart Roster Management System provides a centralized approach to employee scheduling, assignment management, and staffing coverage monitoring.

It focuses on reliable roster generation, employee availability validation, and clear identification of scheduling conflicts and coverage gaps.