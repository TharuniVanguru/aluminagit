const express =
  require("express");

const {

  createJob,

  getJobs,

  getSingleJob,

  updateJob,

  applyJob,

  saveJob,

  getJobApplications,

  getTrendingJobs,

  deleteJob,

  getMyPostedJobs,

  getMyApplications,

  updateApplicationStatus,

  getJobAnalytics,

} = require(
  "../controllers/jobController"
);

const {

  protect,

} = require(
  "../middleware/authMiddleware"
);

const router =
  express.Router();


// ==========================================
// PUBLIC ROUTES
// ==========================================

// GET ALL JOBS
router.get(
  "/",
  getJobs
);

// TRENDING JOBS
router.get(
  "/trending",
  getTrendingJobs
);


// ==========================================
// STUDENT ROUTES
// ==========================================

// GET MY APPLICATIONS
router.get(
  "/my-applications",
  protect,
  getMyApplications
);


// ==========================================
// ALUMNI ROUTES
// ==========================================

// GET MY POSTED JOBS
router.get(
  "/my-jobs",
  protect,
  getMyPostedJobs
);

// JOB ANALYTICS
router.get(
  "/analytics",
  protect,
  getJobAnalytics
);


// ==========================================
// SINGLE JOB
// ==========================================

// GET SINGLE JOB
router.get(
  "/:id",
  getSingleJob
);

// CREATE JOB
router.post(
  "/",
  protect,
  createJob
);

// UPDATE JOB
router.put(
  "/:id",
  protect,
  updateJob
);

// DELETE JOB
router.delete(
  "/:id",
  protect,
  deleteJob
);


// ==========================================
// APPLICATION ROUTES
// ==========================================

// APPLY FOR JOB
router.post(
  "/:id/apply",
  protect,
  applyJob
);

// SAVE JOB
router.post(
  "/:id/save",
  protect,
  saveJob
);

// VIEW APPLICANTS
router.get(
  "/:id/applications",
  protect,
  getJobApplications
);

// UPDATE APPLICATION STATUS
router.put(
  "/:jobId/applications/:applicationId",
  protect,
  updateApplicationStatus
);


// ==========================================
// EXPORT
// ==========================================
module.exports =
  router;