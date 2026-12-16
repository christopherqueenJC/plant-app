import "dotenv/config";

import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { MongoClient, ObjectId } from "mongodb";

const app = express();

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN;
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH;
const JWT_SECRET = process.env.JWT_SECRET;

const requiredEnvironmentVariables = [
  "MONGO_URI",
  "CLIENT_ORIGIN",
  "ADMIN_EMAIL",
  "ADMIN_PASSWORD_HASH",
  "JWT_SECRET"
];

for (const variable of requiredEnvironmentVariables) {
  if (!process.env[variable]) {
    console.error(`Missing environment variable: ${variable}`);
    process.exit(1);
  }
}

const client = new MongoClient(MONGO_URI);

app.use(helmet());

app.use(
  cors({
    origin: CLIENT_ORIGIN,
    credentials: true
  })
);

app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

// Admin login rate limiter
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  message: {
    message: "Too many login attempts. Please try again later."
  }
});

let plantsCollection;

// Format MongoDB documents for React
function formatPlant(plant) {
  return {
    ...plant,
    id: plant._id.toString()
  };
}

// Validate plant data
function validatePlantData(body, isNewPlant = false) {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    return "Plant data must be an object";
  }

  // Do not allow MongoDB operators or dangerous keys
  function checkKeys(value) {
    if (Array.isArray(value)) {
      return value.every(checkKeys);
    }

    if (value && typeof value === "object") {
      for (const key of Object.keys(value)) {
        if (
          key.startsWith("$") ||
          key.includes(".") ||
          key === "__proto__" ||
          key === "constructor" ||
          key === "prototype"
        ) {
          return false;
        }

        if (!checkKeys(value[key])) {
          return false;
        }
      }
    }

    return true;
  }

  if (!checkKeys(body)) {
    return "Invalid plant data";
  }

  if (isNewPlant || body.name !== undefined) {
    if (
      typeof body.name !== "string" ||
      body.name.trim().length === 0 ||
      body.name.trim().length > 150
    ) {
      return "Plant name must be between 1 and 150 characters";
    }
  }

  if (isNewPlant || body.scientificName !== undefined) {
    if (
      typeof body.scientificName !== "string" ||
      body.scientificName.trim().length === 0 ||
      body.scientificName.trim().length > 150
    ) {
      return "Scientific name must be between 1 and 150 characters";
    }
  }

  // Limit string fields to prevent oversized input
  function checkStringLengths(value) {
    if (typeof value === "string") {
      return value.length <= 5000;
    }

    if (Array.isArray(value)) {
      return value.every(checkStringLengths);
    }

    if (value && typeof value === "object") {
      return Object.values(value).every(checkStringLengths);
    }

    return true;
  }

  if (!checkStringLengths(body)) {
    return "Plant information is too long";
  }

  return null;
}

// Admin authentication middleware
function requireAdmin(req, res, next) {
  const token = req.cookies.admin_token;

  if (!token) {
    return res.status(401).json({
      message: "Administrator login required"
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);

    if (decoded.role !== "admin") {
      return res.status(403).json({
        message: "Administrator access required"
      });
    }

    req.admin = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired login"
    });
  }
}

// Admin login
app.post("/admin/login", loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      email.length > 254 ||
      password.length > 200
    ) {
      return res.status(400).json({
        message: "Please enter a valid email and password"
      });
    }

    const emailMatches =
      email.trim().toLowerCase() ===
      ADMIN_EMAIL.trim().toLowerCase();

    const passwordMatches = await bcrypt.compare(
      password,
      ADMIN_PASSWORD_HASH
    );

    if (!emailMatches || !passwordMatches) {
      return res.status(401).json({
        message: "Incorrect email or password"
      });
    }

    const token = jwt.sign(
      { role: "admin" },
      JWT_SECRET,
      { expiresIn: "2h" }
    );

    res.cookie("admin_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 2 * 60 * 60 * 1000
    });

    res.json({
      message: "Admin login successful",
      authenticated: true
    });
  } catch (error) {
    console.error("Admin login error:", error);

    res.status(500).json({
      message: "Login failed"
    });
  }
});

// Admin logout
app.post("/admin/logout", (req, res) => {
  res.clearCookie("admin_token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax"
  });

  res.json({
    message: "Logged out successfully"
  });
});

// Check admin login status
app.get("/admin/me", requireAdmin, (req, res) => {
  res.json({
    authenticated: true
  });
});

// Admin-only view of all plant records
app.get("/admin/plants", requireAdmin, async (req, res) => {
  try {
    const plants = await plantsCollection.find({}).toArray();

    res.json(plants.map(formatPlant));
  } catch (error) {
    console.error("Admin GET plants error:", error);

    res.status(500).json({
      message: "Could not retrieve plant records"
    });
  }
});

// GET all public plants and search plants
app.get("/plants", async (req, res) => {
  try {
    const search = String(req.query.search ?? "").trim();

    let filter = {};

    if (search !== "") {
      filter = {
        $or: [
          { name: { $regex: search, $options: "i" } },
          {
            scientificName: {
              $regex: search,
              $options: "i"
            }
          }
        ]
      };
    }

    const plants = await plantsCollection
      .find(filter)
      .toArray();

    res.json(plants.map(formatPlant));
  } catch (error) {
    console.error("GET plants error:", error);

    res.status(500).json({
      message: "Could not retrieve plants"
    });
  }
});

// GET one public plant by ID
app.get("/plants/:id", async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid plant ID"
      });
    }

    const plant = await plantsCollection.findOne({
      _id: new ObjectId(req.params.id)
    });

    if (!plant) {
      return res.status(404).json({
        message: "Plant not found"
      });
    }

    res.json(formatPlant(plant));
  } catch (error) {
    console.error("GET single plant error:", error);

    res.status(500).json({
      message: "Could not retrieve plant"
    });
  }
});

// POST a new plant - ADMIN ONLY
app.post("/plants", requireAdmin, async (req, res) => {
  try {
    const validationError = validatePlantData(
      req.body,
      true
    );

    if (validationError) {
      return res.status(400).json({
        message: validationError
      });
    }

    const newPlant = {
      ...req.body,
      name: req.body.name.trim(),
      scientificName: req.body.scientificName.trim()
    };

    delete newPlant.id;
    delete newPlant._id;

    const result = await plantsCollection.insertOne(
      newPlant
    );

    const savedPlant = await plantsCollection.findOne({
      _id: result.insertedId
    });

    res.status(201).json(formatPlant(savedPlant));
  } catch (error) {
    console.error("POST plant error:", error);

    res.status(500).json({
      message: "Could not create plant"
    });
  }
});

// PUT update a plant - ADMIN ONLY
app.put("/plants/:id", requireAdmin, async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid plant ID"
      });
    }

    const validationError = validatePlantData(
      req.body,
      false
    );

    if (validationError) {
      return res.status(400).json({
        message: validationError
      });
    }

    const { id, _id, ...updates } = req.body;

    if (updates.name !== undefined) {
      updates.name = updates.name.trim();
    }

    if (updates.scientificName !== undefined) {
      updates.scientificName =
        updates.scientificName.trim();
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: "No plant information provided"
      });
    }

    const result = await plantsCollection.updateOne(
      { _id: new ObjectId(req.params.id) },
      { $set: updates }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        message: "Plant not found"
      });
    }

    const updatedPlant = await plantsCollection.findOne({
      _id: new ObjectId(req.params.id)
    });

    res.json(formatPlant(updatedPlant));
  } catch (error) {
    console.error("PUT plant error:", error);

    res.status(500).json({
      message: "Could not update plant"
    });
  }
});

// DELETE a plant - ADMIN ONLY
app.delete(
  "/plants/:id",
  requireAdmin,
  async (req, res) => {
    try {
      if (!ObjectId.isValid(req.params.id)) {
        return res.status(400).json({
          message: "Invalid plant ID"
        });
      }

      const deletedPlant =
        await plantsCollection.findOneAndDelete({
          _id: new ObjectId(req.params.id)
        });

      if (!deletedPlant) {
        return res.status(404).json({
          message: "Plant not found"
        });
      }

      res.json({
        message: "Plant deleted successfully",
        plant: formatPlant(deletedPlant)
      });
    } catch (error) {
      console.error("DELETE plant error:", error);

      res.status(500).json({
        message: "Could not delete plant"
      });
    }
  }
);

// Connect to MongoDB and start Express
async function startServer() {
  try {
    await client.connect();

    const database = client.db("nativePlantDB");
    plantsCollection = database.collection("plants");

    console.log("Connected to MongoDB!");

    app.listen(PORT, () => {
      console.log(
        `Native Plant API running at http://localhost:${PORT}`
      );
    });
  } catch (error) {
    console.error("Could not connect to MongoDB:", error);
    process.exit(1);
  }
}

startServer();