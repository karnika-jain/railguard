package com.railguard;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class RailguardApplication {
    public static void main(String[] args) {
        SpringApplication.run(RailguardApplication.class, args);
    }
}
