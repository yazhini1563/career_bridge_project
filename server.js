const express = require("express");
const mysql = require("mysql2");
const bcrypt = require("bcrypt");
const path = require("path");

const app = express();

// middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// DB connection
const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "Mysql@2026",
  database: "career_bridge"
});

db.connect(err => {
  if (err) {
    console.log("DB Error ❌", err);
  } else {
    console.log("MySQL Connected ✅");
  }
});


// ================= REGISTER =================
app.post("/register", async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: "All fields required" });
  }

  const checkSql = "SELECT * FROM users WHERE email = ?";
  db.query(checkSql, [email], async (err, result) => {
    if (err) return res.status(500).json({ message: "Server error" });

    if (result.length > 0) {
      return res.status(400).json({ message: "Email already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const insertSql =
      "INSERT INTO users (name, email, password) VALUES (?, ?, ?)";

    db.query(insertSql, [name, email, hashedPassword], (err) => {
      if (err) {
        return res.status(500).json({ message: "Registration failed" });
      }

      res.status(201).json({ message: "Registered Successfully ✅" });
    });
  });
});


// ================= LOGIN =================
app.post("/login", (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "All fields required" });
  }

  const sql = "SELECT * FROM users WHERE email = ?";
  db.query(sql, [email], async (err, result) => {
    if (err) return res.status(500).json({ message: "Server error" });

    if (result.length === 0) {
      return res.status(400).json({ message: "User not found" });
    }

    const user = result[0];
    const match = await bcrypt.compare(password, user.password);

    if (!match) {
      return res.status(400).json({ message: "Invalid password" });
    }

    res.json({
      message: "Login successful ✅",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  });
});


// ================= GET JOBS =================
app.get("/jobs", (req, res) => {
  const sql = `
    SELECT jobs.*, users.name AS recruiter_name
    FROM jobs
    LEFT JOIN users ON jobs.recruiter_id = users.id
    ORDER BY jobs.created_at DESC
  `;

  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ message: "Server error" });

    res.json(results);
  });
});


// ================= ADD JOB =================
app.post("/add-job", (req, res) => {
  const { title, company, location, salary, description, recruiter_id } =
    req.body;

  const sql = `
    INSERT INTO jobs 
    (title, company, location, salary, description, recruiter_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  db.query(
    sql,
    [title, company, location, salary, description, recruiter_id],
    (err) => {
      console.log(err)
      if (err) return res.status(500).json({ message: "Job failed" });

      res.status(201).json({ message: "Job posted successfully ✅" });
    }
  );
});


// ================= UPDATE JOB =================
app.put("/update-job/:id", (req, res) => {
  const { title, company, location, salary, description } = req.body;
  const { id } = req.params;

  const sql =
    "UPDATE jobs SET title=?, company=?, location=?, salary=?, description=? WHERE id=?";

  db.query(
    sql,
    [title, company, location, salary, description, id],
    (err) => {
      if (err) return res.status(500).json({ message: "Update failed" });

      res.json({ message: "Job updated successfully ✅" });
    }
  );
});


// ================= DELETE JOB =================
app.delete("/delete-job/:id", (req, res) => {
  const { id } = req.params;

  db.query("DELETE FROM jobs WHERE id=?", [id], (err) => {
    if (err) return res.status(500).json({ message: "Delete failed" });

    res.json({ message: "Job deleted successfully 🗑️" });
  });
});


// ================= EMPLOYER APPLICANTS =================
app.get("/employer-applicants", (req, res) => {

  const recruiter_id = req.query.recruiter_id;

  const sql = `
    SELECT users.name, users.email, jobs.title, applications.status
    FROM applications
    JOIN users ON applications.user_id = users.id
    JOIN jobs ON applications.job_id = jobs.id
    WHERE jobs.recruiter_id = ?
  `;

  db.query(sql, [recruiter_id], (err, result) => {
    if (err) {
      return res.status(500).json({ message: "Server error" });
    }

    res.json(result);
  });
});


// ================= APPLY JOB =================
app.post("/apply-job", (req, res) => {

  const { user_id, job_id } = req.body;

  if (!user_id || !job_id) {
    return res.status(400).json({ message: "Missing data" });
  }

  const checkSql = `
    SELECT * FROM applications 
    WHERE user_id = ? AND job_id = ?
  `;

  db.query(checkSql, [user_id, job_id], (err, result) => {

    if (err) {
      console.log(err)
      return res.status(500).json({ message: "Server error"  });
    }

    if (result.length > 0) {
      return res.status(400).json({ message: "Application submitted successfully ✅" });
    }

    const insertSql = `
      INSERT INTO applications (user_id, job_id, status)
      VALUES (?, ?, 'Applied')
    `;

    db.query(insertSql, [user_id, job_id], (err2) => {

      if (err2) {
        return res.status(500).json({ message: "Insert failed ❌" });
      }

      res.json({ message: "Application submitted successfully ✅" });
    });

  });

});

app.get("/user/:id", (req, res) => {

  const id = req.params.id;

  db.query(
    "SELECT id, name, email FROM users WHERE id=?",
    [id],
    (err, result) => {

      if (err) return res.status(500).json({ message: "Server error" });

      if (result.length === 0)
        return res.status(404).json({ message: "User not found" });

      res.json(result[0]);
    }
  );

});


app.put("/update-profile/:id", (req, res) => {

  const id = req.params.id;
  const name = req.body.name;

  db.query(
    "UPDATE users SET name=? WHERE id=?",
    [name, id],
    (err) => {

      if (err) return res.status(500).json({ message: "Update failed" });

      res.json({ message: "Profile updated successfully ✅" });
    }
  );

});



// ================= UPLOAD RESUME =================
app.put("/upload-resume/:id", (req, res) => {

  const id = req.params.id;
  const resume = req.body.resume;

  if (!resume) {
    return res.status(400).json({ message: "Resume link required" });
  }

  db.query(
    "UPDATE users SET resume=? WHERE id=?",
    [resume, id],
    (err) => {

      if (err) return res.status(500).json({ message: "Upload failed" });

      res.json({ message: "Resume uploaded successfully ✅" });
    }
  );

});

// ================= SEARCH JOB (STRICT MATCH) =================
app.get("/search-jobs", (req, res) => {

  const title = req.query.title;
  const location = req.query.location;

  let sql = `
    SELECT jobs.*, users.name AS recruiter_name
    FROM jobs
    LEFT JOIN users ON jobs.recruiter_id = users.id
    WHERE 1=1
  `;

  const params = [];

  if (title) {
    sql += " AND jobs.title = ?";
    params.push(title);
  }

  if (location) {
    sql += " AND jobs.location = ?";
    params.push(location);
  }

  sql += " ORDER BY jobs.created_at DESC";

  db.query(sql, params, (err, result) => {

    if (err) {
      return res.status(500).json({ message: "Server error" });
    }

    res.json(result);
  });


  // ================= USER APPLIED JOBS =================
  app.get("/my-applications", (req, res) => {

    const user_id = req.query.user_id;

    const sql = `
    SELECT jobs.title, jobs.company, jobs.location,
           applications.status, applications.applied_at
    FROM applications
    JOIN jobs ON applications.job_id = jobs.id
    WHERE applications.user_id = ?
    ORDER BY applications.applied_at DESC
  `;

    db.query(sql, [user_id], (err, result) => {

      if (err) {
        return res.status(500).json({ message: "Server error" });
      }

      res.json(result);
    });

  });

});




app.get("/admin/employers", (req, res) => {

  db.query(
    "SELECT id, name, email FROM users WHERE role='employer'",
    (err, result) => {

      if (err) {
        return res.status(500).json({ message: "Server error" });
      }

      res.json(result);
    }
  );

});



// ================= ADMIN - VIEW ALL JOBS =================
app.get("/admin/jobs", (req, res) => {

  const sql = `
    SELECT jobs.*, users.name AS recruiter_name
    FROM jobs
    LEFT JOIN users ON jobs.recruiter_id = users.id
    ORDER BY jobs.created_at DESC
  `;

  db.query(sql, (err, result) => {

    if (err) {
      return res.status(500).json({ message: "Server error" });
    }

    res.json(result);
  });

});

app.delete("/admin/delete-job/:id", (req, res) => {

  const { id } = req.params;

  db.query("DELETE FROM jobs WHERE id=?", [id], (err) => {

    if (err) {
      return res.status(500).json({ message: "Delete failed" });
    }

    res.json({ message: "Job deleted" });

  });

});


// ================= ADMIN SYSTEM REPORT =================
app.get("/admin/report", (req, res) => {

  const report = {};

  db.query("SELECT COUNT(*) AS totalUsers FROM users", (err, users) => {

    if (err) return res.status(500).json({ message: "Server error" });

    report.totalUsers = users[0].totalUsers;

    db.query("SELECT COUNT(*) AS totalEmployers FROM users WHERE role='employer'", (err2, emp) => {

      report.totalEmployers = emp[0].totalEmployers;

      db.query("SELECT COUNT(*) AS totalJobs FROM jobs", (err3, jobs) => {

        report.totalJobs = jobs[0].totalJobs;

        db.query("SELECT COUNT(*) AS totalApplications FROM applications", (err4, apps) => {

          report.totalApplications = apps[0].totalApplications;

          res.json(report);

        });

      });

    });

  });

});


// ================= START SERVER =================
app.listen(3000, () => {
  console.log("Server started on http://localhost:3000 🚀");
});