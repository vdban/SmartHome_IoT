import serial.tools.list_ports
import random
import time
import sys
from Adafruit_IO import MQTTClient

# Nhúng Class Pomodoro từ file pomodoro.py
from pomodoro import PomodoroTimer

import os

AIO_USERNAME = os.environ.get("AIO_USERNAME", "vuducbinhan08052005")
AIO_KEY = os.environ.get("AIO_KEY", "YOUR_ADAFRUIT_IO_KEY")

FEED_CONTROL = "pomodoro-control"
FEED_STATUS = "pomodoro-status"

def getPort():
    ports = serial.tools.list_ports.comports()
    N = len(ports)
    commPort = "None"
    for i in range(0, N):
        port = ports[i]
        strPort = str(port)
        # Bổ sung nhận diện các chip CH340 và CP210x thường có trên Yolo UNO
        if "USB Serial Device" in strPort or "CH340" in strPort or "CP210" in strPort:
            splitPort = strPort.split(" ")
            commPort = (splitPort[0])
    return commPort

# Thử mở cổng Serial
try:
    port_name = getPort()
    if port_name != "None":
        ser = serial.Serial(port=port_name, baudrate=115200)
        print(f"Mở cổng Serial thành công tại: {port_name}")
    else:
        print("Không tìm thấy cổng Serial nào đang kết nối!")
        ser = None
except Exception as e:
    print("Không thể mở cổng Serial:", e)
    ser = None

# Callback điều khiển phần cứng qua Serial (Gửi trạng thái và thời gian tới LCD 1602)
def hardware_control(state, time_str="00:00"):
    if ser is not None and ser.is_open:
        try:
            # Gửi gói tin dạng "TRẠNG_THÁI:PHÚT:GIÂY\n" xuống Yolo UNO
            msg = f"{state}:{time_str}\n"
            ser.write(msg.encode('utf-8'))
            print(f">> [HARDWARE] Cập nhật LCD 1602 -> {state} - {time_str}")
        except Exception as e:
            print("Lỗi gửi tín hiệu Serial tới Yolo UNO:", e)

# --- KHỞI TẠO POMODORO ---
def publish_status(status_str):
    client.publish(FEED_STATUS, status_str)

pomodoro = PomodoroTimer(publish_callback=publish_status, hardware_callback=hardware_control)

# Khởi tạo trạng thái ban đầu cho LCD 1602 (Trạng thái chờ)
hardware_control("IDLE", "00:00")

def connected(client):
    print("Ket noi thanh cong ...")
    client.subscribe(FEED_CONTROL)

def subscribe(client , userdata , mid , granted_qos):
    print("Subscribe thanh cong ...")

def disconnected(client):
    print("Ngat ket noi ...")
    sys.exit(1)

def message(client, feed_id, payload):
    print(f"--> Nhan du lieu: [{payload}] tu feed: {feed_id}")
    if feed_id == FEED_CONTROL:
        pomodoro.handle_command(payload)

client = MQTTClient(AIO_USERNAME , AIO_KEY)
client.on_connect = connected
client.on_disconnect = disconnected
client.on_message = message
client.on_subscribe = subscribe
client.connect()
client.loop_background()

last_temp_update = 0

while True:
    current_time = time.time()
    # Cập nhật nhiệt độ mỗi 30 giây (Sử dụng non-blocking để không cản trở pomodoro)
    if current_time - last_temp_update >= 30:
        value = random.randint(0, 100)
        print("Cap nhat bbc-temp:", value)
        client.publish("bbc-temp", value)
        last_temp_update = current_time

    pomodoro.update() # Gọi hàm update liên tục để đếm giờ
    time.sleep(1)     # Ngủ 1 giây để tiết kiệm tài nguyên