import asyncio

from httpx import ASGITransport, AsyncClient

from backend.main import app


def test_health():
    async def check():
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.get("/health")
            assert response.status_code == 200
            assert response.json() == {"status": "ok"}
            schema = await client.get("/openapi.json")
            assert "/health" in schema.json()["paths"]

    asyncio.run(check())
