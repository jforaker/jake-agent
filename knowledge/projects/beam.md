---
id: beam
title: BEAM — wireless sample bridge for the Elektron Digitakt
category: project
kind: fact
summary: BEAM is an independent hardware experiment — an ESP32-S3 bridge that wirelessly transfers audio samples from a Mac to an Elektron Digitakt. A working prototype successfully transferred samples; it is not a commercial product.
tags:
  [
    beam,
    hardware,
    embedded,
    firmware,
    esp32,
    esp32-s3,
    usb host,
    midi,
    wifi,
    electronic music,
    elektron,
    digitakt,
    macos,
    prototype,
    independent,
    unexpected,
  ]
visibility: public
clearance: approved
reviewed: 2026-12-11
verification: owner-stated
updated: 2026-12-11
evidence:
  - kind: owner-statement
    label: BEAM project description written by Jake
related: [break, capabilities, limitations]
project:
  name: BEAM
  tagline: Wireless sample transfer from a Mac to an Elektron Digitakt, through an ESP32-S3.
  status: prototype
  statusDetail: Working prototype that successfully transferred samples wirelessly to the Digitakt. Not a commercially released product.
  ownership: independent
  featured: true
  order: 2
  domains:
    [
      Embedded systems,
      Hardware experimentation,
      Electronic music,
      macOS tooling,
    ]
  stack:
    [
      ESP32-S3,
      Embedded firmware,
      USB host,
      MIDI,
      Wi-Fi,
      Power management,
      macOS helper software,
    ]
  highlights:
    - Embedded firmware on an ESP32-S3.
    - USB host communication with the Digitakt.
    - Wi-Fi link from a macOS helper application.
    - Power management for a standalone device.
    - A working end-to-end transfer to real hardware.
  demonstrates:
    - Willingness and ability to work well outside his professional specialty
    - Embedded and hardware experimentation
    - Debugging across hardware, firmware and desktop software
  limitations:
    - Prototype, not a commercially released product.
    - No revenue, sales or user numbers exist or are recorded.
    - Protocol-level implementation details are not documented in this knowledge base.
  diagrams:
    - id: system
      title: BEAM signal path
      description: A macOS helper sends samples over Wi-Fi to firmware on an ESP32-S3, which talks to the Digitakt as a USB host.
      caveat: Simplified from the project's listed components. Protocol-level details are not documented here.
      groups:
        - { id: mac, label: Mac }
        - { id: bridge, label: BEAM bridge }
        - { id: instrument, label: Instrument }
      nodes:
        - id: helper
          label: macOS helper
          group: mac
          kind: interface
          detail: Desktop software that sends audio samples to the bridge.
        - id: firmware
          label: ESP32-S3 firmware
          group: bridge
          kind: hardware
          detail: Embedded firmware handling Wi-Fi, USB host communication, MIDI and power management.
        - id: digitakt
          label: Elektron Digitakt
          group: instrument
          kind: hardware
          detail: The destination sampler. The prototype successfully received samples wirelessly.
      edges:
        - { from: helper, to: firmware, label: Wi-Fi }
        - { from: firmware, to: digitakt, label: USB host · MIDI }
---

BEAM is an independent, experimental wireless bridge for electronic music hardware.

## Problem

Getting audio samples onto an Elektron Digitakt normally means a cable to the computer. The goal was to transfer samples **wirelessly** from a Mac to the Digitakt.

## Approach

An ESP32-S3 sits between the Mac and the instrument. The project involves embedded firmware, USB host communication, MIDI, Wi-Fi, hardware experimentation, power management and macOS helper software.

## Outcomes

A working prototype successfully transferred samples wirelessly to the Digitakt.

## Limitations

It is a working prototype, not a commercially released product. It has not generated revenue and there are no user numbers.

## What it demonstrates

Jake's willingness and ability to operate well outside his established professional specialty — from React Native into firmware and USB host communication — and get to a working result.

## Motivation, challenges and division of work

Jake deliberately keeps his laptop separate from his music gear. He uses hardware electronic instruments rather than a DAW, and making music is time to detach from the computer. Connecting the Digitakt to his laptop by USB to load samples interrupted that routine, prompting the idea for a wireless device he could leave plugged into the instrument.

The hardest part was finding a programmable USB device that met the requirements for wireless sample transfers. Fine-tuning performance and capabilities then took substantial time and token usage with Fable on high-effort mode.

Fable played a major role by writing C code, a language Jake said he had no experience with. Jake's role included auditing performance and capabilities. He also described soldering a battery unit to the device as a step he needed to take.
