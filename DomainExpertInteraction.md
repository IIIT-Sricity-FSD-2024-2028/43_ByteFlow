# Summary of the Interaction


## Basic Information
- Domain:  Agriculture 
- Problem Statement:  Farm Operations and Activity Management 
- Date of Interaction:  30th January 2026  
- Mode of Interaction:  Video Call 
- Duration (in minutes):  97 minutes
- Publicly Accessible Video Link:  https://drive.google.com/drive/folders/1jBfMoBtlo7EaDzrAJQVPoAmdGJowfQic


---


## Domain Expert Details
- Name of Domain Expert 1:  Mr. Sachin Kulkarni
- Name of Domain Expert 2:  Dr. Atul Zope
- Role / Designation: Crop Expert/Agricultural professor  
- Experience in the Domain: 25 years/30 years  
- Nature of Work: Managerial


---


## Domain Context and Terminology


### Domain Understanding
-  Farm operations and activity management aims to plan, execute, monitor, and optimize daily and seasonal farming activities such as land preparation, sowing, fertilization, irrigation, pest control, and harvesting to ensure efficient use of resources and better crop outcomes.
  
- **Primary goals or outcomes of this problem statement:** 
  - Organize and schedule farm activities  
  - Improve coordination between different farm tasks  
  - Reduce delays and missed activities  
  - Increase crop yield and operational efficiency  
  - Maintain proper records of farm operations 
 


### Key Terminology


| Term | Meaning as explained by the expert |
|-----|----------------------------------|
|Pre-Sowing Activities | Activities carried out before seeds are sown to prepare land and create                                                                                                                  conditions for seed germination and healthy growth of crop|
| sowing               |Sowing activities include all tasks related to planting seeds in the field involving placing the seeds into the correct depth, spacing and time which ensures proper germination |
| post-sowing          | Activities carried out after sowing until harvest, aimed at supporting crop growth, protecting crops and maximizing yield|  
| Economic Threshold Level (ETL) | The pest population level at which control measures must be applied to prevent economic damage to the crop.|
                            


---


## Actors and Responsibilities


| Actor / Role      | Responsibilities                                |
|-------------------|-------------------------------------------------|
| Farmer                              |- Overall farm planning, decision-making, and resource allocation                                                |
 |                                                           |   - Managing crop cycles, and financial planning                                              |
  |                                                          |  - Monitoring farm health, disease treatment, and analytics                                                           |
 |                                                            |   - Supervising workers and ensuring operational efficiency                                         |
| Supervisor                         | - Provide advisory to farmer over chat|
|                                    | - Perform regular and complaint-based inspection of farm fields and follow-up |
|                                    | - maintains farm records|
| Worker                                |   - Executing assigned farming tasks (plowing, planting, irrigation, harvesting)                          |
 |                                                              |    - Following safety protocols and reporting field issues promptly                                               |
 |                                                              |    - Maintaining attendance and adhering to work schedules                                                       |  
 |                                                              |   - Using tools/equipment properly and assisting in farm maintenance                                            |


---


## Core Workflows


### Workflow 1
- Trigger / Start Condition:
  Start of a new cropping season (Kharif / Rabi / Zaid)
- Steps Involved:
  1. Selection of crop based on season and land suitability
  2. Estimate cost and availability of resources
  3. Planning of sowing activities (pre-sowing, sowing and post-sowing)
  4. Scheduling of irrigation and application of fertilizers and pesticides
  5. Performing Harvesting and post-harvesting activites.

- Outcome / End Condition: The farmer has a ready-to-use crop plan, with all activities scheduled and the system actively tracking and reminding them.

### Workflow 2
- Trigger / Start Condition: Unusual crop conditions seen while routine insepction
  1. Crop health is regularly observed in regular inspection
  2. Pests or diseases are identified if any and then logged in the system
  3. ETL (Economic Threshold level) test is carried out to determine the severity to decide the treatment
  4. Suitable fertilizer or pesticide and dosage are decided
  5. Treatment activities are scheduled and resources are assigned
  6. Treatment details are recorded for tracking and future reference

  - Outcome / End Condition: Appropriate issue is identified, treated and logged in the system.

---


## Rules, Constraints, and Exceptions
**Mandatory Rules or Policies:**
- Only approved fertilizers and pesticides should be used for specific crops as per government guidelines. 
- Records of chemical usage should be maintained for compliance and traceability.
- Irrigation should follow recommended schedules to avoid waterlogging or wastage.


**Constraints or Limitations:**
- Crop-stage–specific guidance is not readily available at the time of action.
- Weather updates are not integrated into daily farm planning.
- Information about crop requirements is scattered across multiple sources and hard to access when needed.
- Important tasks are missed due to lack of timely reminders and alerts.
 
**Common Exceptions or Edge Cases:-**
- Activities are repeated or missed because there is no clear record of what has already been done.
- Farmers forget the last date or quantity of fertilizer or pesticide application.
- Different crops on the same farm get mixed up in terms of schedules or requirements.
- Tasks are delayed because reminders are not set for critical crop stages.
 
**Situations Where Things Usually Go Wrong:**
- Errors occur when water is either overused or underused due to poor monitoring or lack of clear guidance
- When the same chemical is repeatedly used, it leads to resistance in pests or reduced effectiveness
- Mistakes happen when pest or disease symptoms are misidentified, leading to ineffective treatment
---


## Current Challenges and Pain Points
**Difficult or inefficient parts of the process:**
- Manual tracking of multiple activities simultaneously using paper or basic spreadsheets leads to disorganized records
- Coordinating between farmers, supervisors, and workers without a centralized communication system causes task confusion
- Planning crop cycles and resource allocation involves complex calculations and guesswork without proper tools


**Common delays, errors, or misunderstandings:**
- Inadequate knowledge about fertilizers and other chemicals leading to incorrect usage on crops
- Payment calculation mistakes and wage disputes due to manual attendance tracking
- Delayed response to crop diseases or pest infestations from lack of timely reporting


**Hardest information to track or manage:**
- Exact growth stage of each crop and matching with the correct requirements
- Keeping financial records that clearly link day-to-day farm activities with their costs and the final revenue is difficult.
- Real-time progress of multiple ongoing activities and worker productivity metrics
- Historical data for decision-making (past crop performance, input effectiveness, cost patterns) is usually on paper,  which is hard to maintain


---


## Assumptions & Clarifications
**Assumptions that were confirmed:**
- An automated system is required in today’s world to manage and digitalize the processes
- Misuse of chemicals is a common cause of reduced yield.
- Decision of what crop to grow heavily depends on the previous few year’s performance of 
  the crops 
- There is no single solution that works for everyone in farming. Practices change from place to place depending on soil, climate, and crop conditions.
 
**Assumptions that were corrected:**
- Workflow is not 4 steps - We assumed only sowing, irrigation, pesticide, and harvesting, but there are 20+ activities ranging from land preparation, weeding, to soil testing and a lot more.
- Each crop has a different timeline and process to follow. Not all crops have to follow the same methods. 
- Irrigation varies by crop. Different methods are required for different crops, example - sprinkler system, drip irrigation, manual irrigation etc.
- Different crops need different amounts of water. How much water a crop gets depends on its water requirements and the stage it’s at, such as seedling, growing, or fully mature. 

**Open questions requiring follow-up:**
- How is the process of selling after the harvesting of crops? What are the problems in that process ?
- What are some common mistakes which farmers make ?
