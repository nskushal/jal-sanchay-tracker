# Jal-Sanchay Tracker (Android Studio Project)

This directory contains the Kotlin source code for the native Android version of the Jal-Sanchay Tracker.

## Project Structure
- `app/src/main/java/.../`
  - `data/`: Room Database, DAO, Entities
  - `ui/`: Activities, ViewModels, Components
  - `repository/`: Data Repository layer
- `app/src/main/res/layout/`: XML Layouts

## Core Formula
`Water Saved = Area × Rainfall × 0.0929 × 0.8` (Runoff Coefficient)

## Setup
1. Open this logic and XML in Android Studio.
2. Ensure you have Kotlin and Jetpack Room dependencies in `build.gradle`.
3. Target API level 21+.
