import { app, Menu } from "electron";
import { loadMapping } from "./services/anime/mapping-service";

app.setName("MediaManager");

Menu.setApplicationMenu(null);