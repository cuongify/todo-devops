import mongoose from "mongoose";
import taskModel from "../models/taskModel.js";
import userModel from "../models/userModel.js";
import { createTransport } from 'nodemailer';
import validator from "validator";
import dotenv from "dotenv";
dotenv.config();

const sendMail = (email, subject, title, description) => {
    const transporter = createTransport({
        service: 'gmail',
        auth: {
            user: process.env.GMAIL_USERNAME,
            pass: process.env.GMAIL_PASSWORD
        }
    });

    const mailOptions = {
        from: process.env.GMAIL_USERNAME,
        to: email,
        subject: subject,
        html: `<h1>Task added successfully</h1><h2>Title: ${validator.escape(title)}</h2><h3>Description: ${validator.escape(description)}</h3>`
    };

    transporter.sendMail(mailOptions, function (error, info) {
        if (error) {
            console.log(error);
        } else {
            console.log('Email sent response: ' + info.response);
        }
    });
}

const addTask = async (req, res) => {
    const { title, description } = req.body;
    if (typeof title !== "string" || !title || typeof description !== "string" || !description) {
        return res.status(400).json({ message: "Title and description are required" });
    }

    try {
        const userId = req.user.id;
        const task = await taskModel.create({ title, description, completed: false, userId });
        const user = await userModel.findById(userId);
        if (user) sendMail(user.email, "Task Added", task.title, task.description);
        res.status(200).json({ message: "Task added successfully", task });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
}

const updateTask = async (req, res) => {
    const { id } = req.params;
    const { completed } = req.body;
    if (!mongoose.isValidObjectId(id) || typeof completed !== "boolean") {
        return res.status(400).json({ message: "Invalid request" });
    }

    try {
        const task = await taskModel.findOneAndUpdate({ _id: id, userId: req.user.id }, { completed }, { new: true });
        if (!task) return res.status(404).json({ message: "Task not found" });
        res.status(200).json(task);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
}

const removeTask = async (req, res) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ message: "Invalid request" });
    }

    try {
        const task = await taskModel.findOneAndDelete({ _id: id, userId: req.user.id });
        if (!task) return res.status(404).json({ message: "Task not found" });
        res.status(200).json({ message: "Task deleted successfully" });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
}

const getTask = (req, res) => {
    taskModel.find({ userId: req.user.id })
        .then((data) => res.status(200).json(data))
        .catch((error) => res.status(500).json({ message: error.message }))
}
export { addTask, getTask, updateTask, removeTask }
