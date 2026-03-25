const fs = require("fs");
const path = require("path");
const { v4: uuidv4 } = require("uuid");

// ── Mock MinIO Client ───────────────────────────────────────────────────────
class MockMinioClient {
  constructor() {
    this.storageDir = path.join(__dirname, "../..", "mock_storage");
    if (!fs.existsSync(this.storageDir)) {
      fs.mkdirSync(this.storageDir, { recursive: true });
    }
  }

  async bucketExists() { return true; }
  async makeBucket() { return true; }

  async putObject(bucket, objectName, buffer) {
    const bucketDir = path.join(this.storageDir, bucket);
    if (!fs.existsSync(bucketDir)) fs.mkdirSync(bucketDir, { recursive: true });
    fs.writeFileSync(path.join(bucketDir, objectName), buffer);
    return true;
  }

  async statObject(bucket, objectName) {
    const filePath = path.join(this.storageDir, bucket, objectName);
    const stats = fs.statSync(filePath);
    return {
      size: stats.size,
      metaData: { "content-type": "application/octet-stream" }
    };
  }

  async getObject(bucket, objectName) {
    const filePath = path.join(this.storageDir, bucket, objectName);
    return fs.createReadStream(filePath);
  }
}

// ── Mock Metadata Model ─────────────────────────────────────────────────────
const MOCK_DB = path.join(__dirname, "../..", "mock_db.json");

const MetadataMock = {
  async create(data) {
    const records = await this.find();
    const newRecord = { ...data, _id: uuidv4(), createdAt: new Date() };
    records.push(newRecord);
    fs.writeFileSync(MOCK_DB, JSON.stringify(records, null, 2));
    return newRecord;
  },

  find() {
    const fetch = async () => {
      if (!fs.existsSync(MOCK_DB)) return [];
      try {
        return JSON.parse(fs.readFileSync(MOCK_DB, "utf-8"));
      } catch {
        return [];
      }
    };
    
    // Create a promise and attach .sort() to it to mimic Mongoose Query
    const promise = fetch();
    promise.sort = function() { return this; };
    return promise;
  }
};

module.exports = {
  minioClient: new MockMinioClient(),
  Metadata: MetadataMock
};
