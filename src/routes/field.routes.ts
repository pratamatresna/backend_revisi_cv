import { Router } from "express";
import { fieldController } from "../controllers/field.controller.js";

export const fieldRoutes = Router();

fieldRoutes.get("/", fieldController.list);
