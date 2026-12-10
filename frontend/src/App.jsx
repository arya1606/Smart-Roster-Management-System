
import { useEffect, useState } from "react";
import "./App.css";

const API = "https://smart-roster-management-system-uv9a.onrender.com";

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function App() {
  const [employees, setEmployees] = useState([]);
  const [brands, setBrands] = useState([]);
  const [pods, setPods] = useState([]);
  const [processes, setProcesses] = useState([]);
  const [roster, setRoster] = useState([]);
  const [assignments, setAssignments] = useState([]);

  const [weeklyOffs, setWeeklyOffs] = useState([]);
  const [operatingRules, setOperatingRules] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [leaves, setLeaves] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [currentPage, setCurrentPage] = useState("Dashboard");

  const [coverageGaps, setCoverageGaps] = useState([]);
  const [generationConflicts, setGenerationConflicts] = useState([]);
  const [hasGenerated, setHasGenerated] = useState(false);

  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );

  const [showEmployeeForm, setShowEmployeeForm] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);

  const [showAssignmentForm, setShowAssignmentForm] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);

  const [showRosterForm, setShowRosterForm] = useState(false);
  const [editingRoster, setEditingRoster] = useState(null);

  const [weeklyOffForm, setWeeklyOffForm] = useState({
    employee_id: "",
    weekday: "0",
  });

  const [ruleForm, setRuleForm] = useState({
    brand_id: "",
    process_id: "",
    weekday: "0",
    is_working_day: true,
    minimum_staff: "1",
    operates_on_holidays: false,
  });

  const [holidayForm, setHolidayForm] = useState({
    date: "",
    name: "",
    brand_id: "",
  });

  const [leaveForm, setLeaveForm] = useState({
    employee_id: "",
    start_date: "",
    end_date: "",
    leave_type: "Annual Leave",
    status: "pending",
  });

  const [rosterFilters, setRosterFilters] = useState({
    pod: "",
    brand: "",
    process: "",
    employee: "",
  });

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    employee_code: "",
    pod_id: "",
  });

  const [assignmentFormData, setAssignmentFormData] = useState({
    employee_id: "",
    brand_id: "",
    process_id: "",
  });

  const [rosterFormData, setRosterFormData] = useState({
    employee_id: "",
    brand_id: "",
    process_id: "",
    roster_date: "",
  });

  // LOAD DATA

  async function loadData() {
    try {
      const endpoints = [
        "employees",
        "brands",
        "pods",
        "processes",
        "roster",
        "assignments",
        "weekly-offs",
        "operating-rules",
        "holidays",
        "leaves",
      ];

      const responses = await Promise.all(
        endpoints.map((endpoint) => fetch(`${API}/${endpoint}`))
      );

      if (responses.some((response) => !response.ok)) {
        throw new Error("Unable to load data from the backend.");
      }

      const data = await Promise.all(
        responses.map((response) => response.json())
      );

      setEmployees(data[0]);
      setBrands(data[1]);
      setPods(data[2]);
      setProcesses(data[3]);
      setRoster(data[4]);
      setAssignments(data[5]);
      setWeeklyOffs(data[6]);
      setOperatingRules(data[7]);
      setHolidays(data[8]);
      setLeaves(data[9]);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const navigation = [
    "Dashboard",
    "Employees",
    "Brands",
    "Pods",
    "Processes",
    "Assignments",
    "Calendar & Availability",
    "Roster",
  ];

  // COMMON HELPER FUNCTIONS

  function employeeName(id) {
    const employee = employees.find((item) => item.id === Number(id));

    return employee
      ? `${employee.employee_code} - ${employee.name}`
      : `Employee #${id}`;
  }

  function brandName(id) {
    return (
      brands.find((item) => item.id === Number(id))?.name ||
      `Brand #${id}`
    );
  }

  function processName(id) {
    return (
      processes.find((item) => item.id === Number(id))?.name ||
      `Process #${id}`
    );
  }

  function dayName(day) {
    return DAYS[Number(day)] || `Day ${day}`;
  }

  async function postRecord(endpoint, payload, successMessage) {
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API}/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || result.error || "Unable to save record."
        );
      }

      await loadData();
      setSuccess(successMessage);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setSaving(false);
    }
  }

  // MONTHLY ROSTER GENERATION

  async function handleGenerateRoster() {
    if (!selectedMonth) {
      setError("Please select a month.");
      return;
    }

    if (!window.confirm(`Generate the roster for ${selectedMonth}?`)) {
      return;
    }

    setGenerating(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API}/roster/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: selectedMonth }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || result.message || "Unable to generate roster."
        );
      }

      setCoverageGaps(result.coverage_gaps || []);
      setGenerationConflicts(result.conflicts || []);
      setHasGenerated(true);

      await loadData();

      setSuccess(
        `Roster generation completed for ${selectedMonth}. ${
          result.generated_count || 0
        } new roster entries generated.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  // EMPLOYEE FUNCTIONS

  function handleInputChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function openAddEmployeeForm() {
    setEditingEmployee(null);

    setFormData({
      name: "",
      email: "",
      employee_code: "",
      pod_id: "",
    });

    setShowEmployeeForm(true);
    setError("");
    setSuccess("");
  }

  function openEditEmployeeForm(employee) {
    setEditingEmployee(employee);

    setFormData({
      name: employee.name,
      email: employee.email,
      employee_code: employee.employee_code,
      pod_id: employee.pod_id ?? "",
    });

    setShowEmployeeForm(true);
    setError("");
    setSuccess("");
  }

  function closeEmployeeForm() {
    setShowEmployeeForm(false);
    setEditingEmployee(null);
    setError("");
  }

  async function handleEmployeeSubmit(event) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    const isEditing = Boolean(editingEmployee);

    const url = isEditing
      ? `${API}/employees/${editingEmployee.id}`
      : `${API}/employees`;

    try {
      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          pod_id: formData.pod_id
            ? Number(formData.pod_id)
            : null,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to save employee."
        );
      }

      await loadData();

      setShowEmployeeForm(false);
      setEditingEmployee(null);

      setSuccess(
        isEditing
          ? "Employee updated successfully!"
          : "Employee added successfully!"
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleEmployeeStatus(employee) {
    const isActive = employee.is_active;
    const action = isActive ? "deactivate" : "reactivate";

    if (
      !window.confirm(
        isActive
          ? `Are you sure you want to deactivate ${employee.name}?`
          : `Are you sure you want to reactivate ${employee.name}?`
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API}/employees/${employee.id}/${action}`,
        { method: "PATCH" }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to update employee status."
        );
      }

      await loadData();

      setSuccess(
        isActive
          ? `${employee.name} has been deactivated successfully!`
          : `${employee.name} has been reactivated successfully!`
      );
    } catch (err) {
      setError(err.message);
    }
  }

  // ASSIGNMENT FUNCTIONS

  function openAddAssignmentForm() {
    setEditingAssignment(null);

    setAssignmentFormData({
      employee_id: "",
      brand_id: "",
      process_id: "",
    });

    setShowAssignmentForm(true);
    setError("");
    setSuccess("");
  }

  function openEditAssignmentForm(assignment) {
    setEditingAssignment(assignment);

    setAssignmentFormData({
      employee_id: String(assignment.employee_id),
      brand_id: String(assignment.brand_id),
      process_id: String(assignment.process_id),
    });

    setShowAssignmentForm(true);
    setError("");
    setSuccess("");
  }

  function closeAssignmentForm() {
    setShowAssignmentForm(false);
    setEditingAssignment(null);
    setError("");
  }

  function handleAssignmentInputChange(event) {
    const { name, value } = event.target;

    setAssignmentFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleAssignmentSubmit(event) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    const isEditing = Boolean(editingAssignment);

    const url = isEditing
      ? `${API}/assignments/${editingAssignment.id}`
      : `${API}/assignments`;

    try {
      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_id: Number(assignmentFormData.employee_id),
          brand_id: Number(assignmentFormData.brand_id),
          process_id: Number(assignmentFormData.process_id),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to save assignment."
        );
      }

      await loadData();

      setShowAssignmentForm(false);
      setEditingAssignment(null);

      setSuccess(
        isEditing
          ? "Assignment updated successfully!"
          : "Employee assigned successfully!"
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAssignment(assignment) {
    if (
      !window.confirm(
        `Are you sure you want to delete the assignment for ${employeeName(
          assignment.employee_id
        )}?`
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API}/assignments/${assignment.id}`,
        { method: "DELETE" }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to delete assignment."
        );
      }

      await loadData();
      setSuccess("Assignment deleted successfully!");
    } catch (err) {
      setError(err.message);
    }
  }

  // ROSTER EDITING FUNCTIONS

  function openEditRosterForm(entry) {
    setEditingRoster(entry);

    setRosterFormData({
      employee_id: String(entry.employee_id),
      brand_id: String(entry.brand_id),
      process_id: String(entry.process_id),
      roster_date: entry.roster_date,
    });

    setShowRosterForm(true);
    setError("");
    setSuccess("");
  }

  function handleRosterInputChange(event) {
    const { name, value } = event.target;

    setRosterFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function closeRosterForm() {
    setShowRosterForm(false);
    setEditingRoster(null);
    setError("");
  }

  async function handleRosterSubmit(event) {
    event.preventDefault();

    if (!editingRoster) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API}/roster/${editingRoster.id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employee_id: Number(rosterFormData.employee_id),
            brand_id: Number(rosterFormData.brand_id),
            process_id: Number(rosterFormData.process_id),
            roster_date: rosterFormData.roster_date,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error ||
          result.message ||
          "Unable to update roster."
        );
      }

      await loadData();

      setShowRosterForm(false);
      setEditingRoster(null);

      setSuccess("Roster entry updated successfully!");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function handleRosterFilterChange(event) {
    const { name, value } = event.target;

    setRosterFilters((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function clearRosterFilters() {
    setRosterFilters({
      pod: "",
      brand: "",
      process: "",
      employee: "",
    });
  }

  // CALENDAR AND AVAILABILITY FUNCTIONS

  async function handleWeeklyOffSubmit(event) {
    event.preventDefault();

    const saved = await postRecord(
      "weekly-offs",
      {
        employee_id: Number(weeklyOffForm.employee_id),
        weekday: Number(weeklyOffForm.weekday),
      },
      "Weekly off added successfully!"
    );

    if (saved) {
      setWeeklyOffForm({
        employee_id: "",
        weekday: "0",
      });
    }
  }

  async function handleOperatingRuleSubmit(event) {
    event.preventDefault();

    const saved = await postRecord(
      "operating-rules",
      {
        brand_id: Number(ruleForm.brand_id),
        process_id: Number(ruleForm.process_id),
        weekday: Number(ruleForm.weekday),
        is_working_day: ruleForm.is_working_day,
        minimum_staff: Number(ruleForm.minimum_staff),
        operates_on_holidays: ruleForm.operates_on_holidays,
      },
      "Operating rule added successfully!"
    );

    if (saved) {
      setRuleForm({
        brand_id: "",
        process_id: "",
        weekday: "0",
        is_working_day: true,
        minimum_staff: "1",
        operates_on_holidays: false,
      });
    }
  }

  async function handleHolidaySubmit(event) {
    event.preventDefault();

    const payload = {
      date: holidayForm.date,
      name: holidayForm.name,
      brand_id: holidayForm.brand_id
        ? Number(holidayForm.brand_id)
        : null,
    };

    const saved = await postRecord(
      "holidays",
      payload,
      "Holiday added successfully!"
    );

    if (saved) {
      setHolidayForm({
        date: "",
        name: "",
        brand_id: "",
      });
    }
  }

  async function handleLeaveSubmit(event) {
    event.preventDefault();

    if (leaveForm.end_date < leaveForm.start_date) {
      setError(
        "Leave end date cannot be before the start date."
      );
      return;
    }

    const saved = await postRecord(
      "leaves",
      {
        employee_id: Number(leaveForm.employee_id),
        start_date: leaveForm.start_date,
        end_date: leaveForm.end_date,
        leave_type: leaveForm.leave_type,
        status: leaveForm.status,
      },
      "Leave record added successfully!"
    );

    if (saved) {
      setLeaveForm({
        employee_id: "",
        start_date: "",
        end_date: "",
        leave_type: "Annual Leave",
        status: "pending",
      });
    }
  }

  // COMMON TABLE

  function renderTable(headers, rows) {
    return (
      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              {headers.map((header) => (
                <th key={header}>{header}</th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rows.length > 0 ? (
              rows.map((row, index) => (
                <tr key={index}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex}>{cell}</td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={headers.length}>
                  No records found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  }

  // DASHBOARD

  function renderDashboard() {
    const stats = [
      {
        title: "Total Employees",
        value: employees.length,
        icon: "👥",
      },
      {
        title: "Total Brands",
        value: brands.length,
        icon: "🏢",
      },
      {
        title: "Total Pods",
        value: pods.length,
        icon: "📋",
      },
      {
        title: "Total Processes",
        value: processes.length,
        icon: "⚙️",
      },
    ];

    return (
      <>
        <section className="stats-grid">
          {stats.map((stat) => (
            <div className="stat-card" key={stat.title}>
              <div className="stat-icon">{stat.icon}</div>

              <div>
                <p>{stat.title}</p>
                <h2>{stat.value}</h2>
              </div>
            </div>
          ))}
        </section>

        <section className="content-card">
          <div className="section-heading">
            <div>
              <h2>System Overview</h2>
              <p>Your workforce information at a glance.</p>
            </div>

            <span className="status">Backend Connected</span>
          </div>

          <div className="overview-grid">
            <div>
              <h3>
                {employees.filter((e) => e.is_active).length}
              </h3>
              <p>Active Employees</p>
            </div>

            <div>
              <h3>{brands.length}</h3>
              <p>Registered Brands</p>
            </div>

            <div>
              <h3>{pods.length}</h3>
              <p>Available Pods</p>
            </div>

            <div>
              <h3>{processes.length}</h3>
              <p>Business Processes</p>
            </div>
          </div>
        </section>
      </>
    );
  }

  // EMPLOYEE FORM

  function renderEmployeeForm() {
    return (
      <section className="content-card employee-form-card">
        <div className="section-heading">
          <div>
            <h2>
              {editingEmployee
                ? "Edit Employee"
                : "Register New Employee"}
            </h2>
            <p>Enter the employee details below.</p>
          </div>
        </div>

        <form
          onSubmit={handleEmployeeSubmit}
          className="employee-form"
        >
          <div className="form-group">
            <label htmlFor="employeeName">Full Name</label>
            <input
              id="employeeName"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              placeholder="Enter employee name"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="employeeEmail">Email Address</label>
            <input
              id="employeeEmail"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleInputChange}
              placeholder="Enter email address"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="employeeCode">Employee Code</label>
            <input
              id="employeeCode"
              name="employee_code"
              value={formData.employee_code}
              onChange={handleInputChange}
              placeholder="Example: DS031"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="employeePod">Assign Pod</label>
            <select
              id="employeePod"
              name="pod_id"
              value={formData.pod_id}
              onChange={handleInputChange}
            >
              <option value="">Not Assigned</option>

              {pods.map((pod) => (
                <option key={pod.id} value={pod.id}>
                  {pod.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-actions">
            <button type="submit" disabled={saving}>
              {saving
                ? "Saving..."
                : editingEmployee
                  ? "Save Changes"
                  : "Save Employee"}
            </button>

            <button
              type="button"
              className="cancel-button"
              onClick={closeEmployeeForm}
            >
              Cancel
            </button>
          </div>
        </form>
      </section>
    );
  }

  function renderEmployees() {
    return (
      <section className="content-card">
        <div className="section-heading">
          <div>
            <h2>Employee Directory</h2>
            <p>View and manage all registered employees.</p>
          </div>

          <div className="employee-heading-actions">
            <span>{employees.length} Employees</span>
            <button onClick={openAddEmployeeForm}>
              + Add Employee
            </button>
          </div>
        </div>

        {showEmployeeForm && renderEmployeeForm()}

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Employee Code</th>
                <th>Name</th>
                <th>Email</th>
                <th>Pod ID</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {employees.length ? (
                employees.map((employee) => (
                  <tr key={employee.id}>
                    <td>{employee.employee_code}</td>
                    <td>{employee.name}</td>
                    <td>{employee.email}</td>
                    <td>{employee.pod_id ?? "Not Assigned"}</td>

                    <td>
                      <span
                        className={
                          employee.is_active
                            ? "status active-status"
                            : "status inactive-status"
                        }
                      >
                        {employee.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td>
                      <div className="employee-actions">
                        <button
                          className="edit-button"
                          onClick={() =>
                            openEditEmployeeForm(employee)
                          }
                        >
                          Edit
                        </button>

                        <button
                          className={
                            employee.is_active
                              ? "deactivate-button"
                              : "reactivate-button"
                          }
                          onClick={() =>
                            handleEmployeeStatus(employee)
                          }
                        >
                          {employee.is_active
                            ? "Deactivate"
                            : "Reactivate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6">No employees found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  // BRANDS, PODS AND PROCESSES

  function renderBrands() {
    return (
      <section className="content-card">
        <div className="section-heading">
          <div>
            <h2>Brand Management</h2>
            <p>View all registered brands.</p>
          </div>

          <span>{brands.length} Brands</span>
        </div>

        {renderTable(
          ["Brand ID", "Brand Name"],
          brands.map((brand) => [
            brand.id,
            brand.name,
          ])
        )}
      </section>
    );
  }

  function renderPods() {
    return (
      <section className="content-card">
        <div className="section-heading">
          <div>
            <h2>Pod Management</h2>
            <p>View available teams and pod leads.</p>
          </div>

          <span>{pods.length} Pods</span>
        </div>

        {renderTable(
          ["Pod ID", "Pod Name", "Lead Employee ID"],
          pods.map((pod) => [
            pod.id,
            pod.name,
            pod.lead_employee_id ?? "Not Assigned",
          ])
        )}
      </section>
    );
  }

  function renderProcesses() {
    return (
      <section className="content-card">
        <div className="section-heading">
          <div>
            <h2>Process Management</h2>
            <p>View all business processes.</p>
          </div>

          <span>{processes.length} Processes</span>
        </div>

        {renderTable(
          ["Process ID", "Process Name"],
          processes.map((process) => [
            process.id,
            process.name,
          ])
        )}
      </section>
    );
  }

  // ASSIGNMENT FORM AND PAGE

  function renderAssignmentForm() {
    const activeEmployees = employees.filter(
      (employee) => employee.is_active
    );

    return (
      <section className="content-card employee-form-card">
        <div className="section-heading">
          <div>
            <h2>
              {editingAssignment
                ? "Edit Assignment"
                : "Create New Assignment"}
            </h2>
            <p>Select an employee, brand and process.</p>
          </div>
        </div>

        <form
          onSubmit={handleAssignmentSubmit}
          className="employee-form"
        >
          <div className="form-group">
            <label htmlFor="assignmentEmployee">Employee</label>

            <select
              id="assignmentEmployee"
              name="employee_id"
              value={assignmentFormData.employee_id}
              onChange={handleAssignmentInputChange}
              required
            >
              <option value="">Select Employee</option>

              {activeEmployees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.employee_code} - {employee.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="assignmentBrand">Brand</label>

            <select
              id="assignmentBrand"
              name="brand_id"
              value={assignmentFormData.brand_id}
              onChange={handleAssignmentInputChange}
              required
            >
              <option value="">Select Brand</option>

              {brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="assignmentProcess">Process</label>

            <select
              id="assignmentProcess"
              name="process_id"
              value={assignmentFormData.process_id}
              onChange={handleAssignmentInputChange}
              required
            >
              <option value="">Select Process</option>

              {processes.map((process) => (
                <option key={process.id} value={process.id}>
                  {process.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-actions">
            <button type="submit" disabled={saving}>
              {saving
                ? "Saving..."
                : editingAssignment
                  ? "Save Changes"
                  : "Create Assignment"}
            </button>

            <button
              type="button"
              className="cancel-button"
              onClick={closeAssignmentForm}
            >
              Cancel
            </button>
          </div>
        </form>
      </section>
    );
  }

  function renderAssignments() {
    return (
      <section className="content-card">
        <div className="section-heading">
          <div>
            <h2>Employee Assignments</h2>
            <p>
              Manage employee allocations across brands and processes.
            </p>
          </div>

          <div className="employee-heading-actions">
            <span>{assignments.length} Assignments</span>
            <button onClick={openAddAssignmentForm}>
              + Add Assignment
            </button>
          </div>
        </div>

        {showAssignmentForm && renderAssignmentForm()}

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Assignment ID</th>
                <th>Employee</th>
                <th>Brand</th>
                <th>Process</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {assignments.length ? (
                assignments.map((assignment) => (
                  <tr key={assignment.id}>
                    <td>{assignment.id}</td>
                    <td>{employeeName(assignment.employee_id)}</td>
                    <td>{brandName(assignment.brand_id)}</td>
                    <td>{processName(assignment.process_id)}</td>

                    <td>
                      <div className="employee-actions">
                        <button
                          className="edit-button"
                          onClick={() =>
                            openEditAssignmentForm(assignment)
                          }
                        >
                          Edit
                        </button>

                        <button
                          className="deactivate-button"
                          onClick={() =>
                            handleDeleteAssignment(assignment)
                          }
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5">No assignments found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  // CALENDAR AND AVAILABILITY PAGE

  function renderCalendarAvailability() {
    const activeEmployees = employees.filter(
      (employee) => employee.is_active
    );

    return (
      <>
        <section className="content-card">
          <div className="section-heading">
            <div>
              <h2>Employee Weekly Offs</h2>
              <p>Set each employee's regular weekly day off.</p>
            </div>

            <span>{weeklyOffs.length} Records</span>
          </div>

          <form
            onSubmit={handleWeeklyOffSubmit}
            className="employee-form"
          >
            <div className="form-group">
              <label htmlFor="weeklyOffEmployee">Employee</label>

              <select
                id="weeklyOffEmployee"
                value={weeklyOffForm.employee_id}
                onChange={(e) =>
                  setWeeklyOffForm({
                    ...weeklyOffForm,
                    employee_id: e.target.value,
                  })
                }
                required
              >
                <option value="">Select Employee</option>

                {activeEmployees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.employee_code} - {employee.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="weeklyOffDay">Weekly Off Day</label>

              <select
                id="weeklyOffDay"
                value={weeklyOffForm.weekday}
                onChange={(e) =>
                  setWeeklyOffForm({
                    ...weeklyOffForm,
                    weekday: e.target.value,
                  })
                }
                required
              >
                {DAYS.map((day, index) => (
                  <option key={day} value={index}>
                    {day}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-actions">
              <button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Add Weekly Off"}
              </button>
            </div>
          </form>

          {renderTable(
            ["Employee", "Weekly Off"],
            weeklyOffs.map((item) => [
              employeeName(item.employee_id),
              dayName(item.weekday),
            ])
          )}
        </section>

        <section className="content-card">
          <div className="section-heading">
            <div>
              <h2>Brand and Process Operating Rules</h2>
              <p>
                Configure working days and minimum staffing for each process.
              </p>
            </div>

            <span>{operatingRules.length} Rules</span>
          </div>

          <form
            onSubmit={handleOperatingRuleSubmit}
            className="employee-form"
          >
            <div className="form-group">
              <label htmlFor="ruleBrand">Brand</label>

              <select
                id="ruleBrand"
                value={ruleForm.brand_id}
                onChange={(e) =>
                  setRuleForm({
                    ...ruleForm,
                    brand_id: e.target.value,
                  })
                }
                required
              >
                <option value="">Select Brand</option>

                {brands.map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="ruleProcess">Process</label>

              <select
                id="ruleProcess"
                value={ruleForm.process_id}
                onChange={(e) =>
                  setRuleForm({
                    ...ruleForm,
                    process_id: e.target.value,
                  })
                }
                required
              >
                <option value="">Select Process</option>

                {processes.map((process) => (
                  <option key={process.id} value={process.id}>
                    {process.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="ruleDay">Weekday</label>

              <select
                id="ruleDay"
                value={ruleForm.weekday}
                onChange={(e) =>
                  setRuleForm({
                    ...ruleForm,
                    weekday: e.target.value,
                  })
                }
                required
              >
                {DAYS.map((day, index) => (
                  <option key={day} value={index}>
                    {day}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="minimumStaff">
                Minimum Staff Required
              </label>

              <input
                id="minimumStaff"
                type="number"
                min="0"
                value={ruleForm.minimum_staff}
                onChange={(e) =>
                  setRuleForm({
                    ...ruleForm,
                    minimum_staff: e.target.value,
                  })
                }
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="workingDay">Working Day?</label>

              <select
                id="workingDay"
                value={String(ruleForm.is_working_day)}
                onChange={(e) =>
                  setRuleForm({
                    ...ruleForm,
                    is_working_day: e.target.value === "true",
                  })
                }
              >
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="holidayOperation">
                Operates on Holidays?
              </label>

              <select
                id="holidayOperation"
                value={String(ruleForm.operates_on_holidays)}
                onChange={(e) =>
                  setRuleForm({
                    ...ruleForm,
                    operates_on_holidays: e.target.value === "true",
                  })
                }
              >
                <option value="false">No</option>
                <option value="true">Yes</option>
              </select>
            </div>

            <div className="form-actions">
              <button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Add Operating Rule"}
              </button>
            </div>
          </form>

          {renderTable(
            [
              "Brand",
              "Process",
              "Weekday",
              "Working Day",
              "Minimum Staff",
              "Operates on Holidays",
            ],
            operatingRules.map((rule) => [
              brandName(rule.brand_id),
              processName(rule.process_id),
              dayName(rule.weekday),
              rule.is_working_day ? "Yes" : "No",
              rule.minimum_staff,
              rule.operates_on_holidays ? "Yes" : "No",
            ])
          )}
        </section>

        <section className="content-card">
          <div className="section-heading">
            <div>
              <h2>Holiday Calendar</h2>
              <p>
                Add global holidays or holidays specific to a brand.
              </p>
            </div>

            <span>{holidays.length} Holidays</span>
          </div>

          <form
            onSubmit={handleHolidaySubmit}
            className="employee-form"
          >
            <div className="form-group">
              <label htmlFor="holidayName">Holiday Name</label>

              <input
                id="holidayName"
                value={holidayForm.name}
                onChange={(e) =>
                  setHolidayForm({
                    ...holidayForm,
                    name: e.target.value,
                  })
                }
                placeholder="Example: Christmas"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="holidayDate">Holiday Date</label>

              <input
                id="holidayDate"
                type="date"
                value={holidayForm.date}
                onChange={(e) =>
                  setHolidayForm({
                    ...holidayForm,
                    date: e.target.value,
                  })
                }
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="holidayBrand">Applies To</label>

              <select
                id="holidayBrand"
                value={holidayForm.brand_id}
                onChange={(e) =>
                  setHolidayForm({
                    ...holidayForm,
                    brand_id: e.target.value,
                  })
                }
              >
                <option value="">
                  All Brands (Global Holiday)
                </option>

                {brands.map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-actions">
              <button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Add Holiday"}
              </button>
            </div>
          </form>

          {renderTable(
            ["Holiday Name", "Date", "Applies To"],
            holidays.map((holiday) => [
              holiday.name,
              holiday.date,
              holiday.brand_id
                ? brandName(holiday.brand_id)
                : "All Brands",
            ])
          )}
        </section>

        <section className="content-card">
          <div className="section-heading">
            <div>
              <h2>Employee Leave Records</h2>
              <p>Record planned leave and its current status.</p>
            </div>

            <span>{leaves.length} Leave Records</span>
          </div>

          <form
            onSubmit={handleLeaveSubmit}
            className="employee-form"
          >
            <div className="form-group">
              <label htmlFor="leaveEmployee">Employee</label>

              <select
                id="leaveEmployee"
                value={leaveForm.employee_id}
                onChange={(e) =>
                  setLeaveForm({
                    ...leaveForm,
                    employee_id: e.target.value,
                  })
                }
                required
              >
                <option value="">Select Employee</option>

                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.employee_code} - {employee.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="leaveStart">Start Date</label>

              <input
                id="leaveStart"
                type="date"
                value={leaveForm.start_date}
                onChange={(e) =>
                  setLeaveForm({
                    ...leaveForm,
                    start_date: e.target.value,
                  })
                }
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="leaveEnd">End Date</label>

              <input
                id="leaveEnd"
                type="date"
                value={leaveForm.end_date}
                onChange={(e) =>
                  setLeaveForm({
                    ...leaveForm,
                    end_date: e.target.value,
                  })
                }
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="leaveType">Leave Type</label>

              <select
                id="leaveType"
                value={leaveForm.leave_type}
                onChange={(e) =>
                  setLeaveForm({
                    ...leaveForm,
                    leave_type: e.target.value,
                  })
                }
              >
                <option value="Annual Leave">Annual Leave</option>
                <option value="Sick Leave">Sick Leave</option>
                <option value="Personal Leave">Personal Leave</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="leaveStatus">Leave Status</label>

              <select
                id="leaveStatus"
                value={leaveForm.status}
                onChange={(e) =>
                  setLeaveForm({
                    ...leaveForm,
                    status: e.target.value,
                  })
                }
              >
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            <div className="form-actions">
              <button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Add Leave Record"}
              </button>
            </div>
          </form>

          {renderTable(
            [
              "Employee",
              "Start Date",
              "End Date",
              "Leave Type",
              "Status",
            ],
            leaves.map((leave) => [
              employeeName(leave.employee_id),
              leave.start_date,
              leave.end_date,
              leave.leave_type,
              leave.status,
            ])
          )}
        </section>
      </>
    );
  }

  // ROSTER EDIT FORM

  function renderRosterForm() {
    const activeEmployees = employees.filter(
      (employee) => employee.is_active
    );

    return (
      <section className="content-card employee-form-card">
        <div className="section-heading">
          <div>
            <h2>Edit Roster Entry</h2>
            <p>
              Update the employee, brand, process or roster date.
              The system will check scheduling conflicts before saving.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleRosterSubmit}
          className="employee-form"
        >
          <div className="form-group">
            <label htmlFor="rosterEmployee">Employee</label>

            <select
              id="rosterEmployee"
              name="employee_id"
              value={rosterFormData.employee_id}
              onChange={handleRosterInputChange}
              required
            >
              <option value="">Select Employee</option>

              {activeEmployees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.employee_code} - {employee.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="rosterBrand">Brand</label>

            <select
              id="rosterBrand"
              name="brand_id"
              value={rosterFormData.brand_id}
              onChange={handleRosterInputChange}
              required
            >
              <option value="">Select Brand</option>

              {brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="rosterProcess">Process</label>

            <select
              id="rosterProcess"
              name="process_id"
              value={rosterFormData.process_id}
              onChange={handleRosterInputChange}
              required
            >
              <option value="">Select Process</option>

              {processes.map((process) => (
                <option key={process.id} value={process.id}>
                  {process.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="rosterDate">Roster Date</label>

            <input
              id="rosterDate"
              type="date"
              name="roster_date"
              value={rosterFormData.roster_date}
              onChange={handleRosterInputChange}
              required
            />
          </div>

          <div className="form-actions">
            <button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </button>

            <button
              type="button"
              className="cancel-button"
              onClick={closeRosterForm}
            >
              Cancel
            </button>
          </div>
        </form>
      </section>
    );
  }

  // COVERAGE GAP AND CONFLICT REPORTS

  function renderCoverageReports() {
    if (!hasGenerated) return null;

    return (
      <>
        <section className="content-card">
          <div className="section-heading">
            <div>
              <h2>Staffing Coverage Gaps</h2>
              <p>
                Dates that do not meet the minimum staffing requirements.
              </p>
            </div>

            <span>{coverageGaps.length} Gaps</span>
          </div>

          {coverageGaps.length > 0
            ? renderTable(
                [
                  "Date",
                  "Brand",
                  "Process",
                  "Required",
                  "Available",
                  "Shortage",
                  "Reason",
                ],
                coverageGaps.map((gap) => [
                  gap.date,
                  brandName(gap.brand_id),
                  processName(gap.process_id),
                  gap.required,
                  gap.available,
                  gap.shortage,
                  gap.reason,
                ])
              )
            : (
              <p>
                No staffing coverage gaps were reported.
              </p>
            )}
        </section>

        <section className="content-card">
          <div className="section-heading">
            <div>
              <h2>Roster Conflicts</h2>
              <p>
                Existing roster records requiring manager attention.
              </p>
            </div>

            <span>{generationConflicts.length} Conflicts</span>
          </div>

          {generationConflicts.length > 0
            ? renderTable(
                [
                  "Date",
                  "Employee",
                  "Brand",
                  "Process",
                  "Reason",
                ],
                generationConflicts.map((conflict) => [
                  conflict.date,
                  employeeName(conflict.employee_id),
                  conflict.brand_id
                    ? brandName(conflict.brand_id)
                    : "Not Available",
                  conflict.process_id
                    ? processName(conflict.process_id)
                    : "Not Available",
                  conflict.reason,
                ])
              )
            : (
              <p>No roster conflicts detected.</p>
            )}
        </section>
      </>
    );
  }

  // ROSTER PAGE

  function renderRoster() {
    const filteredRoster = roster.filter((entry) => {
      const employee = employees.find(
        (item) => item.id === entry.employee_id
      );

      const matchesPod =
        !rosterFilters.pod ||
        String(employee?.pod_id ?? "") === rosterFilters.pod;

      const matchesBrand =
        !rosterFilters.brand ||
        String(entry.brand_id) === rosterFilters.brand;

      const matchesProcess =
        !rosterFilters.process ||
        String(entry.process_id) === rosterFilters.process;

      const matchesEmployee =
        !rosterFilters.employee ||
        String(entry.employee_id) === rosterFilters.employee;

      return (
        matchesPod &&
        matchesBrand &&
        matchesProcess &&
        matchesEmployee
      );
    });

    return (
      <>
        <section className="content-card">
          <div className="section-heading">
            <div>
              <h2>Roster Generation</h2>
              <p>
                Select a month to generate the employee roster and check staffing coverage.
              </p>
            </div>
          </div>

          <div className="roster-filters">
            <div className="form-group">
              <label htmlFor="selectedMonth">Select Month</label>

              <input
                id="selectedMonth"
                type="month"
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(e.target.value);
                  setHasGenerated(false);
                  setCoverageGaps([]);
                  setGenerationConflicts([]);
                }}
              />
            </div>

            <button
              type="button"
              onClick={handleGenerateRoster}
              disabled={generating}
            >
              {generating ? "Generating..." : "Generate Roster"}
            </button>
          </div>
        </section>

        {renderCoverageReports()}

        <section className="content-card">
          <div className="section-heading">
            <div>
              <h2>Roster Management</h2>
              <p>
                View roster records across employees, pods, brands and processes.
              </p>
            </div>

            <span>{filteredRoster.length} Records</span>
          </div>

          {showRosterForm && renderRosterForm()}

          <div className="roster-filters">
            <div className="form-group">
              <label htmlFor="filterPod">Filter by Pod</label>

              <select
                id="filterPod"
                name="pod"
                value={rosterFilters.pod}
                onChange={handleRosterFilterChange}
              >
                <option value="">All Pods</option>

                {pods.map((pod) => (
                  <option key={pod.id} value={pod.id}>
                    {pod.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="filterBrand">Filter by Brand</label>

              <select
                id="filterBrand"
                name="brand"
                value={rosterFilters.brand}
                onChange={handleRosterFilterChange}
              >
                <option value="">All Brands</option>

                {brands.map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="filterProcess">Filter by Process</label>

              <select
                id="filterProcess"
                name="process"
                value={rosterFilters.process}
                onChange={handleRosterFilterChange}
              >
                <option value="">All Processes</option>

                {processes.map((process) => (
                  <option key={process.id} value={process.id}>
                    {process.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="filterEmployee">Filter by Employee</label>

              <select
                id="filterEmployee"
                name="employee"
                value={rosterFilters.employee}
                onChange={handleRosterFilterChange}
              >
                <option value="">All Employees</option>

                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.employee_code} - {employee.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="cancel-button"
              onClick={clearRosterFilters}
            >
              Clear Filters
            </button>
          </div>

          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Pod</th>
                  <th>Brand</th>
                  <th>Process</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredRoster.length ? (
                  filteredRoster.map((entry) => {
                    const employee = employees.find(
                      (item) => item.id === entry.employee_id
                    );

                    const pod = pods.find(
                      (item) => item.id === employee?.pod_id
                    );

                    return (
                      <tr key={entry.id}>
                        <td>{employeeName(entry.employee_id)}</td>
                        <td>{pod ? pod.name : "Not Assigned"}</td>
                        <td>{brandName(entry.brand_id)}</td>
                        <td>{processName(entry.process_id)}</td>
                        <td>{entry.roster_date}</td>
                        <td>{entry.status}</td>

                        <td>
                          <button
                            type="button"
                            className="edit-button"
                            onClick={() => openEditRosterForm(entry)}
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="7">
                      No roster records match the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </>
    );
  }

  // PAGE SELECTION

  function renderPage() {
    switch (currentPage) {
      case "Dashboard":
        return renderDashboard();

      case "Employees":
        return renderEmployees();

      case "Brands":
        return renderBrands();

      case "Pods":
        return renderPods();

      case "Processes":
        return renderProcesses();

      case "Assignments":
        return renderAssignments();

      case "Calendar & Availability":
        return renderCalendarAvailability();

      case "Roster":
        return renderRoster();

      default:
        return renderDashboard();
    }
  }

  // MAIN LAYOUT

  return (
    <div className="app">
      <aside className="sidebar">
        <h2>SmartRoster</h2>
        <p className="sidebar-subtitle">Management System</p>

        <nav>
          {navigation.map((page) => (
            <button
              key={page}
              className={currentPage === page ? "active" : ""}
              onClick={() => {
                setCurrentPage(page);
                setError("");
                setSuccess("");

                setShowEmployeeForm(false);
                setEditingEmployee(null);

                setShowAssignmentForm(false);
                setEditingAssignment(null);

                setShowRosterForm(false);
                setEditingRoster(null);
              }}
            >
              {page}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span>Smart Roster</span>
          <small>Management Portal</small>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <h1>{currentPage}</h1>

            <p>
              {currentPage === "Dashboard"
                ? "Welcome to your Smart Roster Management System"
                : `${currentPage} Management`}
            </p>
          </div>

          <div className="profile">Admin</div>
        </header>

        {error && <div className="error">{error}</div>}

        {success && (
          <div className="success-message">{success}</div>
        )}

        {loading ? (
          <p>Loading data...</p>
        ) : (
          renderPage()
        )}
      </main>
    </div>
  );
}

export default App;
