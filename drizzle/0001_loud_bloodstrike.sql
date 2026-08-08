CREATE TABLE `alerts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int NOT NULL,
	`userId` int,
	`riskBand` enum('low','elevated','high') NOT NULL,
	`compositeScore` int NOT NULL,
	`explanation` text,
	`verified` boolean DEFAULT false,
	`elapsedSeconds` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `alerts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int,
	`kind` enum('live','demo','upload') NOT NULL,
	`label` varchar(128),
	`riskBand` enum('low','elevated','high'),
	`interventionFired` boolean DEFAULT false,
	`durationSeconds` int,
	`finalScores` json,
	`optedIn` boolean DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `threatEvents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int NOT NULL,
	`userId` int,
	`category` enum('urgency','secrecy','authority','financial') NOT NULL,
	`phrase` text NOT NULL,
	`note` text,
	`elapsedSeconds` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `threatEvents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `uploads` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int,
	`filename` varchar(255) NOT NULL,
	`mimeType` varchar(128),
	`sizeBytes` int,
	`fileKey` text NOT NULL,
	`fileUrl` text NOT NULL,
	`report` json,
	`riskBand` enum('low','elevated','high'),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `uploads_id` PRIMARY KEY(`id`)
);
