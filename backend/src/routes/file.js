const express = require("express");
const multer = require("multer");
const { v4: uuidv4 } = require("uuid");
const path = require("path");
let minioClient;
if (process.env.USE_MOCK === "true") {
  minioClient = require("../lib/mock").minioClient;
} else {
  minioClient = require("../lib/minio");
}

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

const BUCKET = process.env.MINIO_BUCKET || "ctd-files";

// Ensure bucket exists on first use
async function ensureBucket() {
  const exists = await minioClient.bucketExists(BUCKET);
  if (!exists) {
    await minioClient.makeBucket(BUCKET);
    console.log(`✅ Created MinIO bucket: ${BUCKET}`);
  }
}
if (process.env.USE_MOCK !== "true") {
  ensureBucket().catch(console.error);
}

// POST /api/upload-file
router.post("/upload-file", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file provided. Use field name 'file'." });
    }

    const ext = path.extname(req.file.originalname);
    const objectName = `${uuidv4()}${ext}`;

    await minioClient.putObject(
      BUCKET,
      objectName,
      req.file.buffer,
      req.file.size,
      { "Content-Type": req.file.mimetype }
    );

    const fileUrl = `/storage/${BUCKET}/${objectName}`;

    res.status(201).json({
      message: "File uploaded successfully",
      objectName,
      filePath: fileUrl,
      size: req.file.size,
      mimetype: req.file.mimetype,
    });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/get-file?objectName=<name>
router.get("/get-file", async (req, res) => {
  try {
    const { objectName } = req.query;
    if (!objectName) {
      return res.status(400).json({ error: "objectName query param is required" });
    }

    const stat = await minioClient.statObject(BUCKET, objectName);
    res.setHeader("Content-Type", stat.metaData?.["content-type"] || "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${objectName}"`);

    const stream = await minioClient.getObject(BUCKET, objectName);
    stream.pipe(res);
  } catch (err) {
    if (err.code === "NoSuchKey") {
      return res.status(404).json({ error: "File not found" });
    }
    console.error("Download error:", err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
