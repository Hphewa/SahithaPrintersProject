// src/components/HelpFloat.jsx
import { Link } from "react-router-dom";
export default function HelpFloat() {
  return (
    <Link
      to="/support"
      className="btn btn-primary fixed bottom-6 right-6 shadow-lg"
      title="Need help?"
    >
      Help
    </Link>
  );
}
