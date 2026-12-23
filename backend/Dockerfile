FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt ./backend/
RUN python -m pip install --no-cache-dir -r backend/requirements.txt
COPY . ./backend/
USER 65534:65534
CMD ["python", "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
