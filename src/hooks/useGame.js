import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import * as games from '../firebase/games.js';

// Live state of one game: players, admin-excluded people, reveal gate state, who plays, who is dead
export function useGame(game) {
  const { users, setError } = useApp();
  const [players, setPlayers] = useState([]);
  const [gameCfg, setGameCfg] = useState({ excluded: [], expectedEmails: [], revealOpen: false });

  useEffect(() => {
    const onErr = (e) => setError(e.message);
    const offs = [
      games.subscribePlayers(game, setPlayers, onErr),
      games.subscribeGameConfig(game, setGameCfg, onErr),
    ];
    return () => offs.forEach((o) => o());
  }, [game, setError]);

  return useMemo(() => {
    const ex = new Set(gameCfg.excluded || []);
    const byId = new Map(players.map((p) => [p.id, p]));
    const playing = users.filter((u) => !ex.has(u.id));       // people the admin enabled for this game
    const dead = new Set(players.filter((p) => p.dead).map((p) => p.id));
    return {
      players,
      byId,
      excluded: ex,
      revealOpen: Boolean(gameCfg.revealOpen),
      playing,
      dead,
      nameOf: (id) => users.find((u) => u.id === id)?.name || 'Unknown',
      countryOfId: (id) => countryOf(users.find((u) => u.id === id)),
    };
  }, [players, gameCfg, users]);
}

export const countryOf = (u) => u?.country || u?.clan || '';
