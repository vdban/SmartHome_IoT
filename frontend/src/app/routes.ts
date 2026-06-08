import { createBrowserRouter } from "react-router";
import { Layout } from "./components/Layout";
import { HomeDashboard } from "./components/HomeDashboard";
import { DevicesControl } from "./components/DevicesControl";
import { PomodoroTimer } from "./components/PomodoroTimer";
import { Notifications } from "./components/Notifications";
import { Settings } from "./components/Settings";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Layout,
    children: [
      { index: true, Component: HomeDashboard },
      { path: "devices", Component: DevicesControl },
      { path: "pomodoro", Component: PomodoroTimer },
      { path: "notifications", Component: Notifications },
      { path: "settings", Component: Settings },
    ],
  },
]);
