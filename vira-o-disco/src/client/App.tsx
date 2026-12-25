import { useEffect, useState } from 'react';
import { Home } from './screens/Home';
import { RoomScreen } from './screens/RoomScreen';

export function go(path: string) {
  history.pushState(null, '', path);
  dispatchEvent(new PopStateEvent('popstate'));
}

export function App() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const on = () => { setPath(location.pathname); scrollTo(0, 0); };
    addEventListener('popstate', on);
    return () => removeEventListener('popstate', on);
  }, []);
  const code = /^\/j\/([^/]+)\/?$/.exec(path)?.[1]?.toUpperCase();
  return code ? <RoomScreen key={code} code={code} /> : <Home />;
}
