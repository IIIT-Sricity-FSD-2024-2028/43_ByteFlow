// Choices carried over from the original farmer profile.
export const AREA_UNITS = ['Acres', 'Hectares', 'Bigha', 'Gunta', 'Cents'];
export const LANGUAGES = ['English', 'Hindi', 'Telugu', 'Tamil', 'Marathi', 'Punjabi', 'Gujarati', 'Bengali', 'Kannada', 'Malayalam', 'Odia', 'Other'];
export const OWNERSHIP = ['Owned', 'Leased', 'Rented', 'Joint', 'Government Allotted'];
export const SOIL_TYPES = ['Alluvial', 'Black', 'Red', 'Laterite', 'Sandy', 'Clay', 'Loamy', 'Peaty'];
export const IRRIGATION_SOURCES = ['Canal', 'Borewell', 'Well', 'Rain-fed', 'Drip Irrigation', 'Pond / Tank', 'Other'];
export const STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
  'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
  'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir',
  'Ladakh', 'Lakshadweep', 'Puducherry',
];
// Bounding box of India, including both island groups.
export const INDIA = { latitude: [6, 38], longitude: [68, 98] } as const;
