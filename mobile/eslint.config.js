/**
 * ESLint configuration for this Expo project.
 * 
 * This file sets up rules that automatically check our code for style and potential errors.
 * It uses the recommended rules from Expo, and ignores files in the 'dist/' folder
 * because those are automatically generated build files.
 */

// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
]);
