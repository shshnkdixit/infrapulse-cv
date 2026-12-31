FROM python:3.12-slim

WORKDIR /srv

# libgl/libglib are required by OpenCV, which ultralytics imports.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt ultralytics==8.3.60

COPY app ./app
COPY models ./models

ENV MODEL_WEIGHTS=/srv/models/road_damage_yolo.pt
ENV MODEL_REGISTRY=/srv/models/registry.json

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
