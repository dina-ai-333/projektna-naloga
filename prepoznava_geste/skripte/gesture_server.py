import asyncio
import json
import os

import cv2
import joblib
import mediapipe as mp
import numpy as np
import websockets

BASE = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
MODEL_PATH = os.path.join(BASE, "modeli", "gesture_model.pkl")

model = joblib.load(MODEL_PATH)
print("Model naložen:", MODEL_PATH)

mp_hands = mp.solutions.hands
mp_draw = mp.solutions.drawing_utils

# Povezani brskalniki
clients = set()


async def handler(websocket):
    clients.add(websocket)
    print("Brskalnik povezan")
    try:
        await websocket.wait_closed()
    finally:
        clients.discard(websocket)
        print("Brskalnik odklopljen")


def normalize_landmarks(landmarks):
    landmarks = landmarks - landmarks[0]
    scale = np.max(np.linalg.norm(landmarks, axis=1))
    return landmarks, scale


async def camera_loop():
    cap = cv2.VideoCapture(0, cv2.CAP_DSHOW)

    with mp_hands.Hands(
        static_image_mode=False,
        max_num_hands=1,
        min_detection_confidence=0.5,
        min_tracking_confidence=0.5
    ) as hands:

        while True:
            success, frame = cap.read()
            if not success:
                break

            frame = cv2.flip(frame, 1)
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            results = hands.process(rgb)

            gesture_text = "No hand"
            confidence = 0.0
            world_landmarks = None

            if results.multi_hand_landmarks:
                hand_landmarks = results.multi_hand_landmarks[0]

                mp_draw.draw_landmarks(
                    frame,
                    hand_landmarks,
                    mp_hands.HAND_CONNECTIONS
                )

                landmarks = np.array([[lm.x, lm.y, lm.z] for lm in hand_landmarks.landmark])

                # normalizacija (enako kot pri treniranju)
                landmarks, scale = normalize_landmarks(landmarks)

                if scale < 0.25:
                    gesture_text = "Hand too far"
                else:
                    landmarks = landmarks / scale
                    features = landmarks.flatten().reshape(1, -1)

                    proba = model.predict_proba(features)[0]
                    idx = np.argmax(proba)
                    confidence = float(proba[idx])

                    if confidence > 0.6:
                        gesture_text = str(model.classes_[idx])
                    else:
                        gesture_text = "unknown"

                # 3D točke v metrih za premikanje prstov modela
                world_landmarks = [
                    [lm.x, lm.y, lm.z]
                    for lm in results.multi_hand_world_landmarks[0].landmark
                ]

            # pošiljanje podatkov v brskalnik
            if clients:
                message = json.dumps({
                    "gesture": gesture_text,
                    "confidence": confidence,
                    "landmarks": world_landmarks
                })
                websockets.broadcast(clients, message)

            cv2.putText(
                frame,
                f"Gesture: {gesture_text}",
                (10, 50),
                cv2.FONT_HERSHEY_SIMPLEX,
                1,
                (0, 255, 0),
                2
            )

            cv2.imshow("Gesture Recognition", frame)

            if cv2.waitKey(1) & 0xFF == 27:
                break

            # strežnik dobi čas za pošiljanje
            await asyncio.sleep(0)

    cap.release()
    cv2.destroyAllWindows()


async def main():
    async with websockets.serve(handler, "localhost", 8765):
        print("WebSocket strežnik teče na ws://localhost:8765")
        await camera_loop()


asyncio.run(main())
