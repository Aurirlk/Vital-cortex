import React from "react";
import { RouterProvider } from "react-router-dom";
import { router } from "./router";
import { HealthDataProvider } from "./context/HealthDataContext";

const App: React.FC = () => (
  <HealthDataProvider>
    <RouterProvider router={router} />
  </HealthDataProvider>
);

export default App;
