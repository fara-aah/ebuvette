import { useEffect, useState } from "react";
import api from "./services/api";

function App() {
  const [data, setData] = useState([]);

  useEffect(() => {
    api.get("/questions")
      .then(res => setData(res.data))
      .catch(err => console.log(err));
  }, []);

  return (
    <div>
      <h1>Questions</h1>
      {data.map((q, i) => (
        <p key={i}>{q.text}</p>
      ))}
    </div>
  );
}

export default App;