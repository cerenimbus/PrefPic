/*
---> add_2.tsx Camera script
---> RJP -> 2/08/2025 [Started Coding from scratch]
---> RJP -> 2/10/2025 [Create PhotoUri to test Image transfering to the next page]
---> RJP -> 2/14/2025 [Added function to compress image maximum to 1mb image file size]
---> RJP -> 2/15/2025 [Debug errors in URI for image transfer to the next page]
---> RJP -> 3/2/2025 [Added Safeview to the styling]
---> RHCM -> 4/30/2025 [Added switch camera, flash toggle, pinch-to-zoom, and zoom slider]
*/
import { CameraView, CameraType, FlashMode, useCameraPermissions } from "expo-camera";
import { useRef, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
// RHCM 5/28/2026: Switched SafeAreaView to react-native-safe-area-context.
import {
  Button,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Slider from "@react-native-community/slider";
// RHCM 5/15/2026: Import from /legacy. SDK 54 deprecated the old top-level API
// (getInfoAsync, copyAsync, documentDirectory) in favor of new File/Directory
// classes. The legacy entry point keeps the existing call sites working unchanged.
// import * as FileSystem from "expo-file-system";
import * as FileSystem from "expo-file-system/legacy";
import * as ImageManipulator from "expo-image-manipulator";
import { GestureHandlerRootView, PinchGestureHandler } from "react-native-gesture-handler";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect } from "react";
import { encodePhotoUriParam } from "../components/photoUri";
import { debugflag, debugLog } from "../components/debug";

// RHCM 5/28/2026: Clean up old tempImage_*.jpg files in the document directory
// on camera mount. Each shot now writes a uniquely named file (to avoid the
// "overwrite a URI still referenced by other screens" crash), so without this
// cleanup the temp files would accumulate forever and bloat device storage.
// Anything older than 1 hour is fair game — by then the upload either succeeded
// (server has the data) or failed permanently.
async function cleanupOldTempImages() {
  try {
    const dir = FileSystem.documentDirectory;
    if (!dir) return;
    const entries = await FileSystem.readDirectoryAsync(dir);
    const now = Date.now();
    const ONE_HOUR = 60 * 60 * 1000;
    for (const name of entries) {
      if (!name.startsWith("tempImage_") || !name.endsWith(".jpg")) continue;
      // Filenames are tempImage_<timestamp>.jpg
      const tsMatch = name.match(/tempImage_(\d+)\.jpg/);
      if (!tsMatch) continue;
      const ts = parseInt(tsMatch[1], 10);
      if (isNaN(ts)) continue;
      if (now - ts > ONE_HOUR) {
        try {
          await FileSystem.deleteAsync(dir + name, { idempotent: true });
        } catch {
          // Ignore individual delete failures — best-effort cleanup
        }
      }
    }
  } catch (error) {
    console.error("Temp image cleanup failed:", error);
  }
}

export default function CameraScreen() {
  const [facing, setFacing] = useState<CameraType>("back");
  const [permission, requestPermission] = useCameraPermissions();
  const [photo, setPhoto] = useState<string | null>(null);
  const [flash, setFlash] = useState<FlashMode>("off");
  const [zoom, setZoom] = useState(0); // Ranges from 0 to 1
  const cameraRef = useRef<CameraView | null>(null);
  // RHCM 12/08/2026: tap guard for the capture button (see takePicture)
  const isCapturingRef = useRef(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const { procedureName } = useLocalSearchParams<{ procedureName: string }>();

  // RHCM 5/28/2026: Sweep stale temp images each time the camera mounts.
  useEffect(() => {
    cleanupOldTempImages();
  }, []);

  if (!permission) return <View />;
  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.message}>
          We need your permission to show the camera
        </Text>
        <Button onPress={requestPermission} title="Grant Permission" />
      </View>
    );
  }

  const navigateToAddProcedure = async () => {
    setPhoto(null);
    // router.replace("addProcedure");
    // router.back(); //RHCM 10/31/2025: Changed to router.back() to maintain navigation stack
    // RHCM 5/15/2026: Reverted to router.back(). The push approach was creating a brand-new
    // procedureReviewSummary instance that re-fetched from the server. After a take-photo →
    // Back → Cancel sequence, the re-fetch sometimes landed before authorizationCode/deviceID
    // state was ready (race in procedureReviewSummary's effects), so the screen rendered
    // empty. Using back() pops to the existing screen with its data already loaded.
    // const procedureSerial = await AsyncStorage.getItem("currentProcedureSerial");
    // router.push({
    //   pathname: "procedureReviewSummary",
    //   params: { serial: procedureSerial }
    // });
    router.back();
  };

  async function takePicture() {
    if (!cameraRef.current) return;
    // RHCM 12/08/2026: Ignore extra taps while a photo is being taken, so a double tap can't open the preview twice.
    if (isCapturingRef.current) return;
    isCapturingRef.current = true;
    setIsCapturing(true);

    try {
      // const photoData = await cameraRef.current.takePictureAsync({ flash: flash });
      const photoData = await cameraRef.current.takePictureAsync();
      if (!photoData?.uri) throw new Error("Failed to capture photo");

      const compressedPhoto = await compressImage(photoData.uri);
      // RHCM 5/15/2026: Use a unique filename per shot so retakes don't overwrite a URI still
      // referenced by other screens in the navigation stack (was causing image-load crashes
      // on Back after the SDK 54 / RN 0.81 upgrade).
      // const newUri = FileSystem.documentDirectory + "tempImage.jpg";
      const newUri = FileSystem.documentDirectory + `tempImage_${Date.now()}.jpg`;
      await FileSystem.copyAsync({ from: compressedPhoto.uri, to: newUri });
      // RHCM 12/01/2026: Diagnostic - confirm the photo file really exists (and its size) before going to the preview screen.
      // RHCM 12/01/2026: Only runs when debugflag = 1 (components/debug.ts).
      if (debugflag === 1) {
        const copiedInfo = await FileSystem.getInfoAsync(newUri);
        debugLog("📷 Photo saved:", newUri, "exists:", copiedInfo.exists, "size:", copiedInfo.exists ? copiedInfo.size : 0);
      }

      setPhoto(newUri);

      router.push({
        pathname: "reviewImage",
        // RHCM 12/01/2026: Encode the file path once; expo-router decodes params, and Expo Go's folder name
        // contains "%40...%2F...", so an unencoded path arrived changed and the preview couldn't find the file.
        // params: { photoUri: newUri, procedureName },
        params: { photoUri: encodePhotoUriParam(newUri), procedureName },
      });
    } catch (error) {
      console.error("Error capturing photo:", error);
    } finally {
      isCapturingRef.current = false;
      setIsCapturing(false);
    }
  }

  async function compressImage(uri: string, quality = 0.8): Promise<{ uri: string }> {
    let compressed = await ImageManipulator.manipulateAsync(uri, [], { compress: quality });
    const fileInfo = await FileSystem.getInfoAsync(compressed.uri);
    if (fileInfo.exists && fileInfo.size && fileInfo.size > 1024 * 1024) {
      return compressImage(uri, quality - 0.1);
    }
    return compressed;
  }

  return (
    <GestureHandlerRootView style={styles.safeArea}>
      <SafeAreaView style={styles.container}>
        {/* Back Button */}
        <TouchableOpacity style={styles.backButtonContainer} onPress={() => router.back()}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.header}>Add Image for: {procedureName}</Text>

        {/* Camera or Image Preview */}
        <View style={styles.cameraBorder}>
          {photo ? (
            <Image source={{ uri: photo }} style={styles.camera} />
          ) : (
            // RHCM 12/08/2026: The capture button used to be a CHILD of <CameraView>. The SDK 58 expo-camera doesn't
            // support children ("The <CameraView> component does not support children"), and on iOS the camera
            // preview covered the button (QA 1.1.9 item 5). The button is now a sibling, absolutely positioned on top.
            <>
              <PinchGestureHandler
                onGestureEvent={(event) => {
                  const pinchZoom = Math.min(Math.max(event.nativeEvent.scale * zoom, 0), 1);
                  setZoom(pinchZoom);
                }}
              >
                <CameraView
                  ref={cameraRef}
                  style={styles.camera}
                  facing={facing}
                  zoom={zoom}
                  flash={flash}
                />
              </PinchGestureHandler>
              {/* Old version (button inside CameraView):
              <CameraView ...>
                <TouchableOpacity style={styles.captureButton} onPress={takePicture}>
                  <View style={styles.captureInnerButton} />
                </TouchableOpacity>
              </CameraView> */}
              <TouchableOpacity
                style={styles.captureButton}
                onPress={takePicture}
                disabled={isCapturing}
              >
                <View style={styles.captureInnerButton} />
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Zoom Slider */}
        {!photo && (
          <Slider
            style={styles.zoomSlider}
            minimumValue={0}
            maximumValue={1}
            value={zoom}
            onValueChange={(value) => setZoom(value)}
          />
        )}

        {/* Switch Camera Button */}
        {!photo && (
          <TouchableOpacity
            style={styles.toggleButton}
            onPress={() => setFacing(facing === "back" ? "front" : "back")}
          >
            <Text style={styles.toggleButtonText}>Switch Camera</Text>
          </TouchableOpacity>
        )}

        {/* Toggle Flash Button */}
        {!photo && (
          <TouchableOpacity
            style={styles.flashButton}
            onPress={() => setFlash(flash === "off" ? "on" : "off")}
          >
            <Text style={styles.toggleButtonText}>
              Flash: {flash === "off" ? "OFF" : "ON"}
            </Text>
          </TouchableOpacity>
        )}

        {/* Cancel Button */}
        <TouchableOpacity style={styles.cancelButton} onPress={navigateToAddProcedure}>
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

// Styles
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "white",
  },
  container: {
    flex: 1,
    justifyContent: "center",
  },
  message: {
    textAlign: "center",
    paddingBottom: 10,
  },
  camera: {
    width: 355,
    height: 350,
    borderRadius: 15,
    overflow: "hidden",
    alignItems: "center",
  },
  cameraBorder: {
    width: 360,
    height: 350,
    borderWidth: 2,
    borderColor: "transparent",
    borderRadius: 18,
    justifyContent: "center",
    alignSelf: "center",
  },
  captureButton: {
    position: "absolute",
    bottom: 20,
    alignSelf: "center",
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "white",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 4,
    borderColor: "#d1d1d1",
    zIndex: 10, // RHCM 12/08/2026: keep the capture button above the camera preview
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  captureInnerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#fff",
  },
  header: {
    fontSize: 20,
    textAlign: "center",
    marginVertical: 16,
    paddingTop: 15,
  },
  cancelButton: {
    backgroundColor: "#FFFFFF",
    padding: 15,
    borderRadius: 30,
    alignItems: "center",
    borderColor: "#375894",
    top: 15,
    marginTop: 4,
    marginBottom: 22,
    borderWidth: 2,
    minWidth: 350,
    alignSelf: "center",
  },
  cancelButtonText: {
    color: "#375894",
    fontSize: 20,
    fontWeight: "800",
  },
  backButtonContainer: {
    position: "absolute",
    // RHCM 5/15/2026: Bumped top from 20 to 50 so the button clears the device
    // status bar (status bars can be 24-44px tall depending on the device).
    // top: 20,
    top: 50,
    left: 5,
    zIndex: 1,
  },
  backText: {
    fontSize: 18,
    color: "#007AFF",
  },
  toggleButton: {
    backgroundColor: "#007AFF",
    padding: 10,
    borderRadius: 10,
    alignSelf: "center",
    marginTop: 5,
  },
  toggleButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
  },
  flashButton: {
    backgroundColor: "#FFA500",
    padding: 10,
    borderRadius: 10,
    alignSelf: "center",
    marginTop: 5,
  },
  zoomSlider: {
    width: 300,
    alignSelf: "center",
    marginTop: 5,
  },
});
