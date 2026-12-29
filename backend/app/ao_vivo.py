"""Avisos, trocas de sala e lotação em tempo real por SSE. Um processo só (uvicorn com 1 worker);
para mais de um, trocar por PostgreSQL LISTEN/NOTIFY ou Redis."""
import asyncio
import json
from collections import defaultdict

from .evento_atual import evento_id


class Canal:
    def __init__(self) -> None:
        self._canais = defaultdict(set)
        self._loops = {}

    @property
    def ouvintes(self):
        return self._canais[evento_id()]

    def entrar(self) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=100)
        self.ouvintes.add(q)
        self._loops[q] = asyncio.get_running_loop()
        return q

    def sair(self, q: asyncio.Queue) -> None:
        self.ouvintes.discard(q)
        self._loops.pop(q, None)

    def publicar(self, tipo: str, dados: dict) -> None:
        msg = f'event: {tipo}\ndata: {json.dumps(dados, ensure_ascii=False, default=str)}\n\n'

        def enviar(q):
            try:
                q.put_nowait(msg)
            except asyncio.QueueFull:
                self.sair(q)

        for q in self.ouvintes.copy():
            loop = self._loops.get(q)
            if loop and not loop.is_closed():
                loop.call_soon_threadsafe(enviar, q)


canal = Canal()
