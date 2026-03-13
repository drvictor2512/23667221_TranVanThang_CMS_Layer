require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../models/User");
const Content = require("../models/Content");

const mongoUrl = process.env.MONGO_URL;

if (!mongoUrl) {
    console.error("MONGO_URL is not set");
    process.exit(1);
}

const makeBody = (index) =>
    `Sample body ${index + 1}. This is demo content used to test CMS workflow and rendering.`;

const makeMedia = (index) => [
    `https://picsum.photos/seed/cms-${index + 1}/960/540`,
    `https://picsum.photos/seed/cms-thumb-${index + 1}/320/180`,
];

const statuses = [
    "draft",
    "review",
    "published",
    "draft",
    "review",
    "published",
    "draft",
    "published",
    "review",
    "draft",
];

async function upsertDemoUsers() {
    const passwordHash = await bcrypt.hash("12345678", 10);

    const users = [
        { name: "Demo Admin", email: "admin.demo@cms.local", role: "admin" },
        { name: "Demo Editor", email: "editor.demo@cms.local", role: "editor" },
        { name: "Demo Viewer", email: "viewer.demo@cms.local", role: "viewer" },
    ];

    const result = {};

    for (const user of users) {
        const doc = await User.findOneAndUpdate(
            { email: user.email },
            {
                $setOnInsert: {
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    passwordHash,
                },
            },
            { upsert: true, new: true }
        );

        result[user.role] = doc;
    }

    return result;
}

async function seedContent(usersByRole) {
    await Content.deleteMany({ title: /^Sample CMS Post #\d+$/ });

    const docs = Array.from({ length: 10 }).map((_, index) => {
        const status = statuses[index];
        const author = index % 2 === 0 ? usersByRole.editor._id : usersByRole.admin._id;

        const content = {
            title: `Sample CMS Post #${index + 1}`,
            body: makeBody(index),
            media: makeMedia(index),
            status,
            author,
            versions: [],
        };

        if (status === "published") {
            content.publishedAt = new Date();
            content.publishedBy = usersByRole.admin._id;
        }

        if (index % 3 === 0) {
            content.versions.push({
                title: `Sample CMS Post #${index + 1} - previous`,
                body: `Archived version of post ${index + 1}.`,
                media: [],
                updatedAt: new Date(Date.now() - 86400000),
                updatedBy: usersByRole.editor._id,
            });
        }

        return content;
    });

    const inserted = await Content.insertMany(docs);
    return inserted.length;
}

async function run() {
    try {
        await mongoose.connect(mongoUrl);

        const usersByRole = await upsertDemoUsers();
        const count = await seedContent(usersByRole);

        console.log("Seed done.");
        console.log(`Users ready: ${Object.keys(usersByRole).length}`);
        console.log(`Content inserted: ${count}`);
        console.log("Demo password for all demo users: 12345678");
    } catch (error) {
        console.error("Seed failed", error);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}

run();