const GuidanceRequest = require("../models/GuidanceRequest");
const User = require("../models/User");

let Notification = null;

try {
  Notification = require("../models/Notification");
} catch (error) {
  Notification = null;
}

// ==========================================
// SAFE NOTIFICATION
// ==========================================
const createNotificationSafe = async (payload) => {
  try {
    if (Notification) {
      await Notification.create(payload);
    }
  } catch (error) {
    console.log("NOTIFICATION SKIPPED:", error.message);
  }
};

// ==========================================
// ANALYTICS HELPER
// ==========================================
const buildAnalytics = (requests) => {
  return {
    total: requests.length,
    pending: requests.filter((r) => r.status === "Pending").length,
    accepted: requests.filter((r) => r.status === "Accepted").length,
    scheduled: requests.filter((r) => r.status === "Scheduled").length,
    completed: requests.filter((r) => r.status === "Completed").length,
    rejected: requests.filter((r) => r.status === "Rejected").length,
  };
};

// ==========================================
// CREATE GUIDANCE REQUEST
// Student sends request to alumni
// ==========================================
const createRequest = async (req, res) => {
  try {
    const {
      alumniId,
      alumniName,
      domain,
      topic,
      description,
      urgency,
      category,
    } = req.body;

    if (req.user.role !== "student") {
      return res.status(403).json({
        success: false,
        message: "Only students can send guidance requests",
      });
    }

    if (!alumniId || !domain?.trim() || !topic?.trim() || !description?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please fill alumni, domain, topic, and description",
      });
    }

    const alumni = await User.findById(alumniId).select("-password");

    if (!alumni) {
      return res.status(404).json({
        success: false,
        message: "Alumni not found",
      });
    }

    if (alumni.role !== "alumni") {
      return res.status(400).json({
        success: false,
        message: "Guidance request can be sent only to alumni",
      });
    }

    const existingRequest = await GuidanceRequest.findOne({
      studentId: req.user._id,
      alumniId,
      topic: topic.trim(),
      status: { $in: ["Pending", "Accepted", "Scheduled"] },
    });

    if (existingRequest) {
      return res.status(400).json({
        success: false,
        message: "A similar active guidance request already exists",
      });
    }

    const request = await GuidanceRequest.create({
      studentId: req.user._id,
      studentName: req.user.name,
      studentEmail: req.user.email || "",

      alumniId,
      alumniName: alumniName || alumni.name,
      alumniEmail: alumni.email || "",

      domain: domain.trim(),
      topic: topic.trim(),
      description: description.trim(),
      urgency: urgency || "Medium",
      category: category || "General",
      status: "Pending",
    });

    await createNotificationSafe({
      recipient: alumniId,
      sender: req.user._id,
      title: "New Guidance Request",
      message: `${req.user.name} sent a guidance request on ${topic}`,
      type: "guidance",
      priority: urgency ? String(urgency).toLowerCase() : "medium",
      relatedId: request._id,
    });

    return res.status(201).json({
      success: true,
      message: "Guidance request sent successfully",
      request,
    });
  } catch (error) {
    console.log("CREATE REQUEST ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Server Error",
    });
  }
};

// ==========================================
// GET ALUMNI REQUESTS
// Alumni sees requests students sent to them
// ==========================================
const getMyRequests = async (req, res) => {
  try {
    if (req.user.role !== "alumni" && req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only alumni/admin can view incoming guidance requests",
      });
    }

    const requests = await GuidanceRequest.find({
      alumniId: req.user._id,
    })
      .populate("studentId", "name email role branch domain profileImage")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      analytics: buildAnalytics(requests),
      requests,
    });
  } catch (error) {
    console.log("GET ALUMNI REQUESTS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Server Error",
    });
  }
};

// ==========================================
// GET STUDENT REQUESTS
// Student tracks requests they sent
// ==========================================
const getStudentRequests = async (req, res) => {
  try {
    if (req.user.role !== "student" && req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only students/admin can view sent guidance requests",
      });
    }

    const requests = await GuidanceRequest.find({
      studentId: req.user._id,
    })
      .populate("alumniId", "name email role company jobRole domain profileImage")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      total: requests.length,
      analytics: buildAnalytics(requests),
      requests,
    });
  } catch (error) {
    console.log("GET STUDENT REQUESTS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Server Error",
    });
  }
};

// ==========================================
// GET MENTORSHIP CONNECTIONS
// Student = accepted alumni mentors
// Alumni = accepted student mentees
// ==========================================
const getMentorshipConnections = async (req, res) => {
  try {
    const query = {
      status: { $in: ["Accepted", "Scheduled", "Completed"] },
    };

    if (req.user.role === "student") {
      query.studentId = req.user._id;
    } else if (req.user.role === "alumni") {
      query.alumniId = req.user._id;
    } else {
      return res.status(403).json({
        success: false,
        message: "Only students/alumni can view mentorship connections",
      });
    }

    const requests = await GuidanceRequest.find(query)
      .populate("studentId", "name email role branch domain profileImage")
      .populate("alumniId", "name email role company jobRole domain profileImage")
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      total: requests.length,
      connections: requests,
    });
  } catch (error) {
    console.log("GET MENTORSHIP CONNECTIONS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Server Error",
    });
  }
};

// ==========================================
// GET SINGLE REQUEST
// ==========================================
const getSingleRequest = async (req, res) => {
  try {
    const request = await GuidanceRequest.findById(req.params.id)
      .populate("studentId", "name email role branch domain profileImage")
      .populate("alumniId", "name email role company jobRole domain profileImage");

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Request not found",
      });
    }

    const isAllowed =
      request.studentId._id.toString() === req.user._id.toString() ||
      request.alumniId._id.toString() === req.user._id.toString() ||
      req.user.role === "admin";

    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: "Not authorized",
      });
    }

    return res.status(200).json({
      success: true,
      request,
    });
  } catch (error) {
    console.log("GET SINGLE REQUEST ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Server Error",
    });
  }
};

// ==========================================
// UPDATE STATUS
// Alumni accepts/rejects/schedules/completes request
// ==========================================
const updateStatus = async (req, res) => {
  try {
    const { status, meetingLink, scheduledDate, mentorNotes, duration } =
      req.body;

    const allowedStatuses = [
      "Pending",
      "Accepted",
      "Rejected",
      "Scheduled",
      "Completed",
      "Cancelled",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid guidance request status",
      });
    }

    const request = await GuidanceRequest.findById(req.params.id);

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Request not found",
      });
    }

    if (
      request.alumniId.toString() !== req.user._id.toString() &&
      req.user.role !== "admin"
    ) {
      return res.status(403).json({
        success: false,
        message: "Not authorized",
      });
    }

    request.status = status;

    if (meetingLink !== undefined) request.meetingLink = meetingLink;
    if (scheduledDate !== undefined) {
      request.scheduledDate = scheduledDate || null;
    }
    if (mentorNotes !== undefined) request.mentorNotes = mentorNotes;
    if (duration !== undefined) request.duration = Number(duration) || 30;

    const updatedRequest = await request.save();

    await createNotificationSafe({
      recipient: request.studentId,
      sender: req.user._id,
      title: "Guidance Request Updated",
      message: `Your guidance request "${request.topic}" was marked as ${status}`,
      type: "guidance",
      relatedId: request._id,
    });

    return res.status(200).json({
      success: true,
      message: `Guidance request ${status.toLowerCase()} successfully`,
      request: updatedRequest,
    });
  } catch (error) {
    console.log("UPDATE STATUS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Server Error",
    });
  }
};

// ==========================================
// SUBMIT FEEDBACK
// Student submits feedback after accepted/completed session
// ==========================================
const submitGuidanceFeedback = async (req, res) => {
  try {
    const { feedback, rating, studentNotes } = req.body;

    const request = await GuidanceRequest.findById(req.params.id);

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Request not found",
      });
    }

    if (request.studentId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Not authorized",
      });
    }

    request.feedback = feedback || "";
    request.rating = rating || 5;
    request.studentNotes = studentNotes || request.studentNotes || "";
    request.status = "Completed";

    await request.save();

    await createNotificationSafe({
      recipient: request.alumniId,
      sender: req.user._id,
      title: "Guidance Feedback Submitted",
      message: `${req.user.name} submitted feedback for ${request.topic}`,
      type: "guidance",
      relatedId: request._id,
    });

    return res.status(200).json({
      success: true,
      message: "Feedback submitted successfully",
      request,
    });
  } catch (error) {
    console.log("FEEDBACK ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Server Error",
    });
  }
};

// ==========================================
// DELETE REQUEST
// Student deletes own pending/rejected request
// ==========================================
const deleteGuidanceRequest = async (req, res) => {
  try {
    const request = await GuidanceRequest.findById(req.params.id);

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Request not found",
      });
    }

    if (
      request.studentId.toString() !== req.user._id.toString() &&
      req.user.role !== "admin"
    ) {
      return res.status(403).json({
        success: false,
        message: "Not authorized",
      });
    }

    if (["Accepted", "Scheduled", "Completed"].includes(request.status)) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete an accepted or completed guidance request",
      });
    }

    await request.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Guidance request deleted successfully",
    });
  } catch (error) {
    console.log("DELETE REQUEST ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Server Error",
    });
  }
};

// ==========================================
// GUIDANCE STATS
// ==========================================
const getGuidanceStats = async (req, res) => {
  try {
    const query = {};

    if (req.user.role === "student") {
      query.studentId = req.user._id;
    } else if (req.user.role === "alumni") {
      query.alumniId = req.user._id;
    } else {
      return res.status(403).json({
        success: false,
        message: "Only students/alumni can view guidance stats",
      });
    }

    const requests = await GuidanceRequest.find(query);

    return res.status(200).json({
      success: true,
      stats: buildAnalytics(requests),
    });
  } catch (error) {
    console.log("GUIDANCE STATS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Server Error",
    });
  }
};

// ==========================================
// EXPORTS
// ==========================================
module.exports = {
  createRequest,
  getMyRequests,
  getStudentRequests,
  getMentorshipConnections,
  getSingleRequest,
  updateStatus,
  submitGuidanceFeedback,
  deleteGuidanceRequest,
  getGuidanceStats,
};