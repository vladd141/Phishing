
const express = require("express");
const router = express.Router();

const {
    scanUrl,
    getScans,
    getScanDetails
} = require("../controllers/scanController");

router.post("/", scanUrl);

router.get("/", getScans);

router.get("/:id", getScanDetails);

module.exports = router;
