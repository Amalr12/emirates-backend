const express = require("express");
const {
    registerController,
    loginController,
    getProfileController
} = require("./controller/usercontroller");
const {
    createEnquiryController,
    getMyEnquiriesController,
    getAllEnquiriesController,
    getEnquiryByIdController,
    updateEnquiryStatusController,
    deleteEnquiryController
} = require("./controller/enquirycontroller");
const {
    jwtMiddleware,
    adminMiddleware,
    optionalJwtMiddleware
} = require("./middleware/jwtmiddleware");

const routes = new express.Router();

// Health check
routes.get("/health", (req, res) => {
    res.status(200).json({ status: "ok" });
});

// Authentication routes
routes.post("/register", registerController);
routes.post("/login", loginController);
routes.get("/me", jwtMiddleware, getProfileController);

// Enquiry routes (public submission & authenticated user history)
routes.post("/enquiries", optionalJwtMiddleware, createEnquiryController);
routes.get("/enquiries/my", jwtMiddleware, getMyEnquiriesController);

// Admin-only Enquiry CRUD & Status Management routes
routes.get("/admin/enquiries", jwtMiddleware, adminMiddleware, getAllEnquiriesController);
routes.get("/admin/enquiries/:id", jwtMiddleware, adminMiddleware, getEnquiryByIdController);
routes.patch("/admin/enquiries/:id/status", jwtMiddleware, adminMiddleware, updateEnquiryStatusController);
routes.delete("/admin/enquiries/:id", jwtMiddleware, adminMiddleware, deleteEnquiryController);

module.exports = routes;
