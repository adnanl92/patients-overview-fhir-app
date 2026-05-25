import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Layout from "@/components/Layout";
import PatientsPage from "@/pages/PatientsPage";
import SearchPage from "@/pages/SearchPage";
import CreatePatientPage from "@/pages/CreatePatientPage";
import EditPatientPage from "@/pages/EditPatientPage";
import PatientDetailPage from "@/pages/PatientDetailPage";
import ActivityPage from "@/pages/ActivityPage";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<PatientsPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/create" element={<CreatePatientPage />} />
          <Route path="/activity" element={<ActivityPage />} />
          <Route path="/patient/:id" element={<PatientDetailPage />} />
          <Route path="/patient/:id/edit" element={<EditPatientPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
