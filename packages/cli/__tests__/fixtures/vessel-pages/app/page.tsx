export function load() {
  return { title: "Home" };
}

function Heading() {
  return <h1>Home</h1>;
}

export default function HomePage() {
  return <Heading />;
}
