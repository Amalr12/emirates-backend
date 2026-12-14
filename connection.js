const mongoose = require("mongoose");
const { ensureAdminUser } = require("./controller/usercontroller");

const connectionString = process.env.DATABASE;

mongoose
    .connect(connectionString)
    .then(async () => {
        console.log("MongoDB Connected Successfully");
        await ensureAdminUser();
    })
    .catch((err) => {
        console.error(`MongoDB connection Failed Due to : ${err}`);
    });
