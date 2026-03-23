const express = require("express");
const router = express.Router();
let Metadata;
if (process.env.USE_MOCK === "true") {
  Metadata = require("../lib/mock").Metadata;
} else {
  Metadata = require("../models/Metadata");
}

// POST /api/metadata — store metadata
router.post("/metadata", async (req, res) => {
  try {
    const { title, description, filePath } = req.body;

    if (!title || !description || !filePath) {
      return res
        .status(400)
        .json({ error: "title, description, and filePath are required" });
    }

    const doc = await Metadata.create({ title, description, filePath });
    res.status(201).json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/metadata — retrieve all metadata
router.get("/metadata", async (_req, res) => {
  try {
    const docs = await Metadata.find().sort({ createdAt: -1 });
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
