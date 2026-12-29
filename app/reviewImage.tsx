import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState, useEffect } from "react";
// RHCM 5/28/2026: Switched SafeAreaView to react-native-safe-area-context.
// import { SafeAreaView,View, Text, StyleSheet, TouchableOpacity, Image, Alert, Dimensions,ActivityIndicator} from "react-native";
import { View, Text, StyleSheet, TouchableOpacity, Image, Alert, Dimensions,ActivityIndicator} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import CryptoJS from "crypto-js";
import { getDeviceID } from '../components/deviceInfo';
// RHCM 12/01/2026: Expo SDK 58's fetch needs a real file object in FormData (see the "Media" upload below).
import { File } from "expo-file-system";
import { encodePhotoUriParam, resolvePhotoUriParam } from "../components/photoUri";
// RHCM 12/01/2026: Diagnostic logs below only print when debugflag = 1 (components/debug.ts).
import { debugLog, debugWarn } from "../components/debug";
import { Modal } from "react-native";

///Aj 3/14/2025 
//import for zoom in and zoom out 
import ImageViewer from 'react-native-image-zoom-viewer';
import { useSingleTap } from "../components/useSingleTap"; // RHCM 12/08/2026: double-tap guard (QA 1.1.9 item 6)
//Add SafeAreaView RJP <--3/5/2025

export default function ReviewImage() {
  const router = useRouter();
  const singleTap = useSingleTap(); // RHCM 12/08/2026: blocks repeated taps on navigation buttons

  const [photoUriState, setPhotoUriState] = useState<string | null>(null);
  const [isPreview, setIsPreview] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [deviceID, setDeviceID] = useState<{id:string} | null>(null);
  const [retryCount, setRetryCount] = useState(0); // Track retry attempts
  // JCM - 03/26/2025: Add state variable to be used for button feedbacks
  const [retakePictureIsLoading, retakePictureSetIsLoading] = useState(false);
  

   //RJP -> 2/7/2025
  // (import) image and procedure name from add_2.tsx 
  
  const { photoUri, procedureName } = useLocalSearchParams<{
    photoUri: string;
    procedureName: string;
  }>();


  //RJP -> 2/7/2025
  // Decode the photo URI
  //const decodedPhotoUri = photoUri ? decodeURIComponent(photoUri) : null;
  // Store photoUri in a state variable
  

    //RJP 2/11/2025
  //force React Native to reload the image.
  // RHCM 5/28/2026: Removed the "?t=<timestamp>" cache-buster. It used to be
  // appended so the <Image> would refresh when a new pic was taken, but every
  // photo now has a unique filename (tempImage_<ts>.jpg from camera.tsx) so
  // the URI is already different per shot — no cache collision possible.
  //
  // Keeping the "?t=" on the URI also broke uploads: photoUriState is reused
  // as the file URI in FormData, and the native uploader tried to read
  // `file:///.../tempImage_<ts>.jpg?t=<other>`, which doesn't exist. That's
  // what was throwing "Network request failed" every time Next was pressed
  // after a fresh capture under SDK 54 / RN 0.81.
  // useEffect(() => {
  //   if (photoUri) {
  //       // Append a cache-busting query parameter to force image reload
  //     setPhotoUriState(decodeURIComponent(photoUri) + `?t=${Date.now()}`);
  //   } else {
  //     setPhotoUriState(null);
  //   }
  // }, [photoUri]);
  useEffect(() => {
    if (photoUri) {
      // RHCM 12/01/2026: decodeURIComponent() here decoded the path a second time (expo-router already decodes params),
      // turning Expo Go's ".../%2540doomjay09%252FPrefPic/..." into ".../@doomjay09/PrefPic/..." which doesn't exist (ENOENT).
      // setPhotoUriState(decodeURIComponent(photoUri));
      const resolvedUri = resolvePhotoUriParam(photoUri);
      setPhotoUriState(resolvedUri);
      // RHCM 12/01/2026: Diagnostic - log what the preview screen received and whether that file is on disk.
      try {
        const previewFile = new File(resolvedUri || "");
        debugLog("🖼️ Preview photoUri:", resolvedUri, "exists:", previewFile.exists, "size:", previewFile.exists ? previewFile.size : 0);
      } catch (e) {
        debugWarn("🖼️ Preview could not inspect file:", photoUri, e);
      }
    } else {
      debugWarn("🖼️ Preview screen opened with no photoUri");
      setPhotoUriState(null);
    }
  }, [photoUri]);

     useEffect(() => {
        
        const fetchDeviceID = async () => {
          const id = await getDeviceID();
          setDeviceID(id);
        };
          fetchDeviceID();
        }, []);

  //RHCM 5/16/2025
  //Added deletePicture() to delete the previous image for a retake.
  //------------------------------------------------------------------
    
const deletePicture = async () => {
    try {
      console.log("🔹 Starting Delete API call...");

      const procedureSerial = await AsyncStorage.getItem(
        "currentProcedureSerial"
      );
      if (!procedureSerial) {
        Alert.alert(
          "Error",
          "Procedure not found. Please create a procedure first."
        );
        return;
      }
      console.log("🔹 Procedure Serial:", procedureSerial);

      if (!deviceID) {
        Alert.alert("Error", "Device ID not found.");
        return;
      }
      console.log("🔹 Device ID:", deviceID);

      const authorizationCode = await AsyncStorage.getItem("authorizationCode");
      if (!authorizationCode) {
        Alert.alert("Authorization Error", "Please log in again.");
        return;
      }
      console.log("🔹 Authorization Code:", authorizationCode);

      const currentDate = new Date();
      const formattedDate = `${String(currentDate.getMonth() + 1).padStart(
        2,
        "0"
      )}/${String(currentDate.getDate()).padStart(
        2,
        "0"
      )}/${currentDate.getFullYear()}-${String(currentDate.getHours()).padStart(
        2,
        "0"
      )}:${String(currentDate.getMinutes()).padStart(2, "0")}`;

      const keyString = `${deviceID.id}${formattedDate}${authorizationCode}`;
      console.log("🔹 Key String:", keyString);
      const key = CryptoJS.SHA1(keyString).toString();
      console.log("🔹 Generated Key:", key);

      const url = "https://prefpic.com/dev/PPService/DeletePicture.php";
      const formData = new FormData();
      formData.append("DeviceID", deviceID.id);
      formData.append("Date", formattedDate);
      formData.append("Key", key);
      formData.append("AC", authorizationCode);
      formData.append("PrefPicVersion", "1");

      // RHCM 5/15/2026: Original line sent the procedure serial as the Picture field —
      // DeletePicture.php expects a picture serial, so the delete silently matched 0 rows
      // and left ghost pictures on the server. Now resolves the same way editPictureText
      // does: prefer selectedPictureSerial (existing-pic edit) then picture_serial (new pic).
      // formData.append("Picture", procedureSerial);
      let storedSerial = await AsyncStorage.getItem("selectedPictureSerial");
      if (!storedSerial) {
        storedSerial = await AsyncStorage.getItem("picture_serial");
      }
      if (!storedSerial) {
        Alert.alert("Error", "Picture serial not found.");
        return;
      }
      formData.append("Picture", storedSerial);

      const response = await fetch(url, {
        method: "POST",
        body: formData,
        headers: {
          Accept: "application/json",
          "Content-Type": "multipart/form-data",
        },
      });

      const data = await response.text();
      console.log("🔹 API Response Body:", data);
      console.log("🔹 API Response Status:", response.status);

      if (response.ok) {
        // Alert.alert("Success!", "Picture deleted successfully.");

        // Remove the image from AsyncStorage
        const storedImages = await AsyncStorage.getItem("capturedImages");
        if (storedImages) {
          const images = JSON.parse(storedImages);
          const updatedImages = images.filter(
            (img: string) => img !== photoUriState
          );
          await AsyncStorage.setItem(
            "capturedImages",
            JSON.stringify(updatedImages)
          );
        }

        // RHCM 5/15/2026: Picture is gone — drop the stale serial so the next save
        // (Done / Take more) doesn't target a deleted picture.
        await AsyncStorage.removeItem("picture_serial");

        setPhotoUriState(null); // Clear the photo URI state
      } else {
        const errorMessage =
          data.match(/<Message>(.*?)<\/Message>/)?.[1] || "Delete failed.";
        Alert.alert("Delete Failed", errorMessage);
      }
    } catch (error) {
      console.error("🔹 Error during Delete API call:", error);
      Alert.alert("Delete Failed", "An error occurred during the delete.");
    }
  };
  

    
  //------------------------------------------------------------------

//Alberto -> 2/11/2025
//API CALL  -> 2/13/2025
// RHCM 5/15/2026: Replaced the original fire-and-forget delete + 3-second setTimeout
// with an awaited delete. The old version could navigate before DeletePicture.php
// returned, and when Back was pressed mid-flight the app crashed. Also dropped the
// timeout so retakes don't block the UI for 3 seconds.
// const navigateToCamera = () => {
//     //----------------------------------------------------------------------------------------------
//     //JCM 03/27/2025: Set setIsLoading state variable to "true" to disable the Retake pic button
//     retakePictureSetIsLoading(true);
//     //----------------------------------------------------------------------------------------------
//
//     //RHCM 5/16/2025
//     //--------------------------Start----------------------------------------
//     deletePicture();
//     //--------------------------End------------------------------------------
//
//     //----------------------------------------------------------------------------------------------
//     //JCM 03/27/2025: Added a delay navigation until the state update completes.
//     setTimeout(() => {
//       setPhotoUriState(null);
//       router.push({
//         pathname: "camera",
//         params: { procedureName },
//       });
//     //----------------------------------------------------------------------------------------------
//
//       //JCM 03/27/2025: Set setIsLoading state variable to "false" to enable the Retake pic button
//       retakePictureSetIsLoading(false);
//       //----------------------------------------------------------------------------------------------
//     }, 3000);
// };
const navigateToCamera = async () => {
    retakePictureSetIsLoading(true);

    // Await the delete so the picture is actually gone before we navigate
    // (the old setTimeout was racing the API call and leaving ghosts)
    await deletePicture();

    setPhotoUriState(null);
    router.push({
      pathname: "camera",
      params: { procedureName },
    });

    retakePictureSetIsLoading(false);
};
  //open bleed view
  const handleImageClick = () => {
    setIsPreview(true);
  };

  //close bleed view
  const handleClosePreview = () => {
    setIsPreview(false);
  };
  //ALBERTO -> 2/11/2025
  ///API CALL 


  const navigateToReviewSummary = async (fileUri: string, fileType: string) => {
    try {
        console.log("🔹 Starting API call...");

        // Retrieve procedureSerial from AsyncStorage
        const procedureSerial = await AsyncStorage.getItem("currentProcedureSerial");
        if (!procedureSerial) {
            Alert.alert("Error", "Procedure not found. Please create a procedure first.");
            setIsLoading(false); // Reset loading state on error
            return;
        }
        console.log("🔹 Procedure Serial:", procedureSerial);

        // Retrieve deviceID from AsyncStorage
        if (!deviceID) {
            Alert.alert("Error", "Device ID not found.");
            setIsLoading(false); // Reset loading state on error
            return;
        }
        console.log("🔹 Device ID:", deviceID);

        // Retrieve authorizationCode from AsyncStorage
        const authorizationCode = await AsyncStorage.getItem("authorizationCode");
        if (!authorizationCode) {
            Alert.alert("Authorization Error", "Please log in again.");
            setIsLoading(false); // Reset loading state on error
            return;
        }
        console.log("🔹 Authorization Code:", authorizationCode);

        //RHCM 8/7/2025
        // Retrieve selectedDisplayOrder from AsyncStorage
        const displayOrder = await AsyncStorage.getItem("selectedDisplayOrder") || "0"; // Default to "0" if not found
        console.log("🔹 Display Order:", displayOrder);

        // Generate formatted date and key
        const currentDate = new Date();
        const formattedDate = `${String(currentDate.getMonth() + 1).padStart(2, "0")}/${String(
            currentDate.getDate()
        ).padStart(2, "0")}/${currentDate.getFullYear()}-${String(currentDate.getHours()).padStart(2, "0")}:${String(
            currentDate.getMinutes()
        ).padStart(2, "0")}`;

        const keyString = `${deviceID.id}${formattedDate}${authorizationCode}`;
        console.log("🔹 Key String:", keyString);
        const key = CryptoJS.SHA1(keyString).toString();
        console.log("🔹 Generated Key:", key);

        // Create FormData
        const formData = new FormData();
        formData.append("DeviceID", encodeURIComponent(deviceID.id));
        formData.append("Date", formattedDate);
        formData.append("Key", key);
        formData.append("AC", authorizationCode);
        formData.append("PrefPicVersion", "1");
        formData.append("Procedure", procedureSerial);
        formData.append("Type", fileType);
        // RHCM 12/01/2026: Expo SDK 58 replaced fetch with Expo's version, which no longer accepts the old React Native
        // { uri, type, name } object and threw "Unsupported FormDataPart implementation". Attach the photo as an
        // expo-file-system File instead, so fetch can read its bytes. CreatePicture.php only uses the bytes
        // (it detects the MIME type itself), so the file name doesn't matter.
        // formData.append("Media", {
        //     uri: fileUri,
        //     type: fileType,
        //     name: `upload.${fileType.split("/")[1] || "jpg"}`,
        // } as any);
        const mediaFile = new File(fileUri);
        if (!mediaFile.exists) {
            Alert.alert("Error", "The picture file could not be found. Please take the picture again.");
            setIsLoading(false);
            return;
        }
        formData.append("Media", mediaFile as any, `upload.${fileType.split("/")[1] || "jpg"}`);
        // RHCM 12/01/2026: Diagnostic - shows the upload reached the network call and how big the photo is.
        debugLog("🔹 Uploading photo:", fileUri, "size:", mediaFile.size);
        formData.append("DisplayOrder", displayOrder);

        // Make the API call
        const url = "https://prefpic.com/dev/PPService/CreatePicture.php";
        const response = await fetch(url, {
            method: "POST",
            body: formData,
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'multipart/form-data',
            },
        });

        // Handle response
        const data = await response.text();
        console.log("🔹 API Response Body:", data);
        console.log("🔹 API Response Status:", response.status);
        
        // RHCM 12/01/2026: CreatePicture.php reports failures (e.g. "Media error 222", "S3 Upload failed") with HTTP 200,
        // so response.ok alone treated failed uploads as success and the picture silently went missing.
        // Also require <Result>Success</Result>.
        // if (response.ok) {
        const uploadSucceeded = response.ok && /<Result>\s*Success\s*<\/Result>/.test(data);
        if (uploadSucceeded) {
            //Alert.alert("Success!", "Image uploaded successfully.");

            //--------------------------------------------------------------------------------------
            //RJP <---store picture_serial to the async storage
            //  Extract PictureSerial from the API response
            const pictureSerialMatch = data.match(/<PictureSerial>(.*?)<\/PictureSerial>/);
        if (pictureSerialMatch) {
            const pictureSerial = pictureSerialMatch[1];

        //  Store PictureSerial in AsyncStorage
            await AsyncStorage.setItem("picture_serial", pictureSerial);
            console.log(" Picture Serial Stored:", pictureSerial);

        // RHCM 5/15/2026: This is a brand-new picture — clear any leftover existing-pic
        // selection so subsequent saves (Done / Take more) target this pic, not a stale
        // selectedPictureSerial left over from viewing an existing procedure earlier.
            await AsyncStorage.removeItem("selectedPictureSerial");
            await AsyncStorage.removeItem("selectedDisplayOrder");
        } else {
            console.log(" No Picture Serial found in API response.");
        }
        //END RJP 3/4/2025
        //--------------------------------------------------------------------------------------------------

            // RHCM 2/22/2025 Store the image in AsyncStorage
            const storedImages = await AsyncStorage.getItem("capturedImages");
            const imageList = storedImages ? JSON.parse(storedImages) : [];

            // RHCM 2/22/2025 Append the new image
            imageList.push(fileUri);

            // RHCM 2/22/2025 Store updated list (limit to 5 images)
            await AsyncStorage.setItem("capturedImages", JSON.stringify(imageList.slice(0, 5)));

            console.log(" Updated Images List:", imageList);

            // Navigate to viewEditPicture WITH passing photoUri in params
            router.push({
                pathname: "editPictureText",
                // RHCM 12/01/2026: Encode once so expo-router's decode gives the next screen the exact file path.
                // params: { procedureName, photoUri: fileUri },
                params: { procedureName, photoUri: encodePhotoUriParam(fileUri) },
            });
            setIsLoading(false); // Reset loading state on error

        } else {
            const errorMessage = data.match(/<Message>(.*?)<\/Message>/)?.[1] || "Upload failed.";
            Alert.alert("Upload Failed", errorMessage);
            setIsLoading(false); // Reset loading state on error
        }
    } catch (error) {
      console.error("API call error:", error);

     //RHCM 8/7/2025
     // Clear the selectedPictureSerial and selectedDisplayOrder from AsyncStorage 
    await AsyncStorage.removeItem("selectedDisplayOrder");
    console.log("🔹 Cleared selectedDisplayOrder from AsyncStorage");

    // Check if the error is a network error
    if (error instanceof TypeError && error.message === "Network request failed") {
      Alert.alert("Internet Connection Lost", "Reconnecting... This may take a moment.");
    } else {
      Alert.alert("Error", "An unexpected error occurred. Please try again.");
    }

      // RHCM 5/28/2026: Removed recursive retry. The old version called itself via
      // setTimeout and tracked the count in React state — but state updates are
      // async, so back-to-back failures could see a stale retryCount and never
      // stop. The reliable fix is to handle retries inline as a loop with await
      // INSIDE the function (see new try/catch wrapper below). For now we just
      // surface the error to the user — the upload button stays interactive so
      // they can press Next again.
      // // Retry the API call up to 3 times
      // if (retryCount < 3) {
      //   setRetryCount(retryCount + 1);
      //   setTimeout(() => navigateToReviewSummary(fileUri, fileType), 1000); // Retry after 1 second
      // } else {
      //   Alert.alert("Error", "Failed to upload image after multiple attempts. Please check your network and try again.");
      //   setIsLoading(false); // Reset loading state after all retries fail
      // }
      setIsLoading(false);
    }
};


useEffect(() => {
  if (isLoading) {
    navigateToReviewSummary(photoUriState || "", "image/jpeg");
  }
}, [isLoading]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <TouchableOpacity style ={styles.backButtonContainer} onPress={() => router.back()}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.header}>Image for: {procedureName}</Text>

    {/* RJP -> 2/8/2025
          change image source to retrieve image taken from camera
        */}


        {/*Alberto -> 2/11/2025 
        use photoUri instead of decodedPhotoUri
        */}
        {/* Change photoUri to photoUriState lookup for the function -> RJP 2/11/2025 */}
        {photoUriState ? (
          <TouchableOpacity onPress={handleImageClick}>
            {/* RHCM 12/01/2026: Diagnostic - log why the preview image fails to load instead of failing silently. */}
            <Image
              style={styles.image}
              source={{ uri: photoUriState }}
              onLoad={() => debugLog("🖼️ Preview image loaded")}
              onError={(e) => debugWarn("🖼️ Preview image failed to load:", photoUriState, e.nativeEvent?.error)}
            />
          </TouchableOpacity>
        ) : (
          <Text>No image available</Text>// Show this if the URI is invalid or missing
        )}


          {/* Full Image Overlay */}
        {/* fix photoUri to show only one image on display or full image -> RJP 02/11/2025*/}
                {/* AJ 3/14/2025  */}
                    {/* added a zoom in/ zoom out functionality  */}

                    {/* <Modal visible={isPreview} transparent={true} animationType="fade">
      <View style={{ flex: 1, backgroundColor: "rgba(41, 41, 41, 0.8)", justifyContent: "center", alignItems: "center" }}>
        <TouchableOpacity onPress={handleClosePreview} style={styles.closeButton}>
          <Text style={styles.closeButtonText}>X</Text>
        </TouchableOpacity>
        <Image style={styles.fullImage} source={photoUriState ? { uri: photoUriState } : undefined} />
      </View>
    </Modal>
  )} */}
        {isPreview && (
        <Modal visible={isPreview} transparent={true} animationType="fade">
          <View style={{ flex: 1, backgroundColor: "rgba(41, 41, 41, 0.8)", justifyContent: "center", alignItems: "center" }}>
            <TouchableOpacity onPress={handleClosePreview} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>X</Text>
            </TouchableOpacity>
            <ImageViewer
  imageUrls={photoUriState ? [{ url: photoUriState }] : []}
  enableSwipeDown={true}
  onSwipeDown={handleClosePreview}
  enableImageZoom={true}
  style={styles.fullImage}
  renderIndicator={() => <></>} // This removes the 1/1 indicator
/>
          </View>
        </Modal>
)}

        <View style={styles.buttonContainer}>
          {/*----------------------------------------------------------------------------------------------*/}
          {/*JCM - 03/26/2025 Added an activity indicator for button feedback */}
            <TouchableOpacity 
              style={styles.retakebutton} 
              onPress={singleTap(navigateToCamera)}
              disabled = {retakePictureIsLoading}
            >
            
              {retakePictureIsLoading ? (
                <ActivityIndicator size="small" color="#375894" />
              ) : (
                <Text style={styles.retakebuttonText}>Retake</Text>
              )}

            </TouchableOpacity>
          {/*----------------------------------------------------------------------------------------------*/}

  

        {/*=======================================================================================*/}
        {/*RJP <-3/5/2025 add feedback button*/}

          <TouchableOpacity
            style={[styles.nextbutton]}
            onPress={() => setIsLoading(true)}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>Next</Text>
            )}
          </TouchableOpacity>
        {/*=======================================================================================*/}

        </View>
      </View>
    </SafeAreaView>  
  );
}
//Alberto -> 2/19/2025
const  {width, height} = Dimensions.get("window");

const styles = StyleSheet.create({
  //RJP add safe Area 3/5/2025
  safeArea: {
    flex: 1,
    backgroundColor: "white", // Ensures the background matches your screen
  },

  //RJP 3/5/2025 <-- add style to the button when disabled
  disabledButton: {
    backgroundColor: "#A0A0A0", // Gray color when disabled
    flex: 1,
  },
  
  container: {
    flex: 1,
    backgroundColor: "#F5F8FF",
    padding: 16,
    paddingTop: 30,
  },
  backButtonContainer: {
    position: 'absolute',
    // RHCM 5/15/2026: Bumped top from 10 to 50 so the button clears the device
    // status bar (status bars can be 24-44px tall depending on the device).
    // top: 10, // Adjust this value to lower the button
    top: 50,
    left: 5,
    zIndex: 1,
  },
  backText: {
    fontSize: 18,
    color: '#007AFF',
  },
  header: {
    fontSize: 20,
    textAlign: "center",
    marginVertical: 16,
    paddingTop: 15,
  },
  buttonContainer: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "flex-end",
    paddingBottom: 20,
    flexDirection: "row",
    width: "100%",
  },
  nextbutton: {
    backgroundColor: "#375894",
    padding: 16,
    borderRadius: 31,
    alignItems: "center",
    marginLeft: 10,
    width: 120,
    flex: 1,
  },
  retakebutton: {
    backgroundColor: "#FFFFFF",
    padding: 14,
    borderRadius: 31,
    alignItems: "center",
    borderColor: "#375894",
    width: 180,
    borderWidth: 2,
  },
  retakebuttonText: {
    color: "#375894",
    fontSize: 20,
    fontWeight: "600",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "600",
  },
  image: {
    width: width * 0.9, // 90% of screen width
    height: height * 0.60, // 50% of screen height
    marginTop: 1,
    borderRadius: 20,
    alignSelf: "center",
  },
  fullImageOverlay: {
    flex: 1,
    backgroundColor: "rgba(41, 41, 41, 0.8)",
    justifyContent: "center",
    alignItems: "center",
  },
  //Alberto -> 2/19/2025
  //change the width and height of the full image to take account the screen width and height and not use postion absolute
  fullImage: {
    width: width * 1.1, // takes account the screen width
    height: height * 1, // takes account the screen height
    objectFit: "contain",
  },
  closeButton: {
    alignSelf: "flex-end",/// this will put the x button above the image 
    //position: "absolute", this will put the x button inside the image
    top: 140,
    right: 20,
    backgroundColor: "rgb(255, 255, 255)",
    borderRadius: 30,
    padding: 8,
    zIndex: 1001,
    justifyContent: "center",
    alignItems: "center",
  },
  closeButtonText: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#000",
  },
});