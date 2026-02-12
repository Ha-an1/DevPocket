import React, { useState } from 'react';
import { View, Text, TextInput, Button, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import axios from 'axios';

type AddDeviceScreenProps = {
  navigation: StackNavigationProp<RootStackParamList, 'AddDevice'>;
};

export default function AddDeviceScreen({ navigation }: AddDeviceScreenProps) {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handlePair = async () => {
    if (!code || code.length < 6) {
      Alert.alert('Error', 'Please enter a valid 6-digit code');
      return;
    }

    setLoading(true);
    try {
        const backendUrl = await AsyncStorage.getItem('backendUrl');
        const token = await AsyncStorage.getItem('token');

        if (!backendUrl || !token) {
            Alert.alert('Error', 'Session invalid. Please login again.');
            navigation.replace('Login');
            return;
        }

        const res = await axios.post(
            `${backendUrl}/pairing/verify`, 
            { code },
            { headers: { Authorization: `Bearer ${token}` } }
        );

        if (res.data.success) {
            Alert.alert('Success', 'Device paired successfully!');
            navigation.goBack();
        } else {
            Alert.alert('Failed', 'Pairing failed. Try a new code.');
        }

    } catch (error: any) {
        const msg = error.response?.data?.error || error.message;
        Alert.alert('Pairing Failed', msg);
    } finally {
        setLoading(false);
    }
  };

  const COLORS = {
      bg: '#09090b',
      text: '#fafafa',
      textDim: '#a1a1aa',
      primary: '#7C3AED',
      input: '#27272a',
      border: '#3f3f46'
  };

  return (
    <View style={[styles.container, { backgroundColor: COLORS.bg }]}>
      <Text style={[styles.title, { color: COLORS.text }]}>Add New Device</Text>
      <Text style={[styles.subtitle, { color: COLORS.textDim }]}>Enter the code displayed on your computer terminal.</Text>

      <TextInput 
        style={[styles.input, { backgroundColor: COLORS.input, borderColor: COLORS.border, color: COLORS.primary }]} 
        value={code} 
        onChangeText={setCode} 
        placeholder="______"
        placeholderTextColor={COLORS.textDim}
        keyboardType="numeric"
        maxLength={6}
        autoFocus
        selectionColor={COLORS.primary}
      />

      {loading ? (
          <ActivityIndicator size="large" color={COLORS.primary} />
      ) : (
          <Button title="Pair Device" color={COLORS.primary} onPress={handlePair} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 30, justifyContent: 'center' },
  title: { fontSize: 28, fontWeight: 'bold', marginBottom: 15, textAlign: 'center' },
  subtitle: { fontSize: 16, marginBottom: 40, textAlign: 'center', lineHeight: 24 },
  input: { 
      borderWidth: 1, 
      padding: 20, 
      marginBottom: 30, 
      borderRadius: 12, 
      fontSize: 32, 
      fontWeight: 'bold',
      textAlign: 'center', 
      letterSpacing: 8 
  },
});
