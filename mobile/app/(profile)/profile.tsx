/* Edit profile- Lets the logged-in user view their email, upload a 
  profile picture, set their name, write a bio, select their UCSC 
  college and their gender, and saves the profile */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  StyleSheet,
  ScrollView,
  Modal,
  FlatList,
  Alert,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext'; // to show logged-in email
import { useRouter } from 'expo-router';
import env from "../../env.json"; // contains API URL (TEST_URL)

// Local state variables; stores the data until "Save" is pressed
export default function EditProfile() {
  // Acesses context/AuthContext to get user email
  const { user, token } = useAuth(); // get logged in user's email
  const router = useRouter();

  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [college, setCollege] = useState('');
  const [gender, setGender] = useState('');
  const [profilePic, setProfilePic] = useState('');
  const [modalVisible, setModalVisible] = useState(false);

  const colleges = [
    'Cowell College',
    'Stevenson College',
    'Crown College',
    'Merrill College',
    'Porter College',
    'Kresge College',
    'Oakes College',
    'Rachel Carson College',
    'College Nine',
    'College Ten',
  ];

  const defaultPic = require('@/assets/images/default-avatar.png');

  // Get permission to access photos
  useEffect(() => {
    (async () => {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        alert('We need permission to access your photos.');
      }
    })();
  }, []);

  // Fetch user profile from backend
    useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await fetch(`${env.TEST_URL}/api/auth/me`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (data.user) {
          setName(data.user.username || '');
          setBio(data.user.bio || '');
          setCollege(data.user.college || '');
          setGender(data.user.gender || '');
          setProfilePic(data.user.profileImage || '');
        }
      } catch (error) {
        console.log("Error fetching user profile:", error);
      }
    };

    fetchProfile();
  }, [user]);

  // Allows user to pick a profile picture and upload it
  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });

    if (!result.canceled) {
      setProfilePic(result.assets[0].uri);
    }
  };

  // Save profile info to backend
  const handleSave = async () => {
    try {
      const response = await fetch(`${env.TEST_URL}/api/auth/me`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name, 
          bio,
          college,
          gender,
          profileImage: profilePic,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        Alert.alert("Success", "Profile updated!");
      } else {
        console.log("Update error:", data);
        Alert.alert("Error", "Failed to update profile.");
      }

    } catch (error) {
      console.log("Error saving profile:", error);
      Alert.alert("Error", "Network error while saving.");
    }
  };

  // UI Rendering
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f8fafc' }}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButtonWrapper}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Image
              source={require('@/assets/images/blackbackbutton.png')}
              style={styles.backIcon}
              resizeMode="contain"
            />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.title}>Edit Profile</Text>
            <Text style={styles.subtitle}>{user?.email || 'Not logged in'}</Text>
          </View>

          {/* spacer to keep title centered */}
          <View style={styles.headerRightSpacer} />
        </View>

        <TouchableOpacity onPress={pickImage}>
          <Image
            source={profilePic ? { uri: profilePic } : defaultPic}
            style={styles.avatar}
          />
        </TouchableOpacity>
        <Text style={styles.changePhoto}>Tap to change photo</Text>

        <View style={styles.form}>
          {/* Full Name */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Full Name</Text>
            <TextInput
              style={styles.inputControl}
              placeholder="Enter your full name"
              placeholderTextColor="#666"
              value={name}
              onChangeText={setName}
            />
          </View>

          {/* Bio */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Bio</Text>
            <TextInput
              style={[styles.inputControl, { height: 80, paddingTop: 10, paddingBottom: 8 }]}
              placeholder="Write a short bio..."
              placeholderTextColor="#666"
              value={bio}
              onChangeText={setBio}
              multiline
            />
          </View>

          {/* College Affiliation */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>College Affiliation</Text>
            <TouchableOpacity
              style={styles.dropdown}
              onPress={() => setModalVisible(true)}>
              <Text style={styles.dropdownText}>
                {college || 'Select your college'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Dropdown Modal */}
          <Modal
            visible={modalVisible}
            animationType="slide"
            transparent={true}
            onRequestClose={() => setModalVisible(false)}>
            <View style={styles.modalOverlay}>
              <View style={styles.modalContainer}>
                <Text style={styles.modalTitle}>Select College</Text>
                <FlatList
                  data={colleges}
                  keyExtractor={(item: string, index: number) => `${item}-${index}`}
                  renderItem={({ item }: { item: string }) => (
                    <TouchableOpacity
                      style={styles.modalItem}
                      onPress={() => {
                        setCollege(item);
                        setModalVisible(false);
                      }}
                    >
                      <Text style={styles.modalText}>{item}</Text>
                    </TouchableOpacity>
                  )}
                />
                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={() => setModalVisible(false)}>
                  <Text style={styles.closeButtonText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

          {/* Gender */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Gender</Text>
            <View style={styles.genderRow}>
              {['Male', 'Female', 'Non-binary', 'Prefer not to say'].map((g) => (
                <TouchableOpacity
                  key={g}
                  style={[
                    styles.genderButton,
                    gender === g && styles.genderButtonSelected,
                  ]}
                  onPress={() => setGender(g)}>
                  <Text
                    style={[
                      styles.genderText,
                      gender === g && styles.genderTextSelected,
                    ]}>
                    {g}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Save Button */}
          <TouchableOpacity style={styles.btn} onPress={handleSave}>
            <Text style={styles.btnText}>Save Changes</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // === Whole screen container for the edit profile form ===
  container: { padding: 20, paddingBottom: 40 },

  // === Header block containing title/subtitle and avatar ===
  header: { alignItems: 'center', marginBottom: 12 },

  // === Top bar row: back button, centered title, right spacer ===
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  // === Back button hit area on the left ===
  backButtonWrapper: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },

  // === Back arrow icon size ===
  backIcon: {
    width: 18,
    height: 18,
  },

  // === Center container to keep header title centered ===
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },

  // === Right-side spacer matching back button width ===
  headerRightSpacer: {
    width: 40,
  },

  // === Main screen title (e.g., Edit Profile) ===
  title: { fontSize: 24, fontWeight: '700', color: '#1D2A32', marginBottom: 2 },

  // === Subtitle under title (helper text) ===
  subtitle: { fontSize: 13, color: '#6B7280' },

  // === Profile avatar image in edit screen ===
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignSelf: 'center',
    marginBottom: 6,
  },

  // === "Change photo" link under avatar ===
  changePhoto: {
    textAlign: 'center',
    color: '#007AFF',
    marginBottom: 14,
    fontSize: 12,
  },

  // === Wrapper around all form fields ===
  form: { marginTop: 4 },

  // === Group wrapper for a single input + label ===
  inputGroup: { marginBottom: 12 },

  // === Label text above each input ===
  inputLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#222',
    marginBottom: 6,
  },

  // === TextInput control styling ===
  inputControl: {
    height: 46,
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    borderRadius: 10,
    fontSize: 14,
    color: '#111',
    borderWidth: 1,
    borderColor: '#C9D3DB',
  },

  // === Generic dropdown field container (e.g., college picker) ===
  dropdown: {
    height: 46,
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C9D3DB',
    paddingHorizontal: 14,
  },

  // === Text styling inside dropdown ===
  dropdownText: { color: '#111', fontSize: 14 },

  // === Row container for gender choice chips ===
  genderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    // no gap: emulate with margin on children
  },

  // === Single gender chip (unselected) ===
  genderButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#C9D3DB',
    backgroundColor: '#fff',
    marginBottom: 6,
    marginRight: 6,
  },

  // === Selected gender chip override ===
  genderButtonSelected: {
    backgroundColor: '#075eec',
    borderColor: '#075eec',
  },

  // === Gender chip label text (default) ===
  genderText: { color: '#222', fontSize: 14 },

  // === Gender chip label text (selected) ===
  genderTextSelected: { color: '#fff', fontWeight: '600' },

  // === Primary save button at bottom of form ===
  btn: {
    backgroundColor: '#075eec',
    borderRadius: 26,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 10,
  },

  // === Save button text ===
  btnText: { fontSize: 16, fontWeight: '600', color: '#fff' },

  // === Full-screen dim overlay behind modal ===
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // === Inner modal card container ===
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    width: '80%',
    maxHeight: '70%',
  },

  // === Modal title text ===
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 10,
    color: '#111',
  },

  // === Single row option inside modal (e.g., photo source) ===
  modalItem: { paddingVertical: 10 },

  // === Text for each modal option ===
  modalText: { fontSize: 16, color: '#111' },

  // === "Close" button row at bottom of modal ===
  closeButton: {
    marginTop: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },

  // === "Close" button label text ===
  closeButtonText: { color: '#007AFF', fontWeight: '600', fontSize: 16 },
});
