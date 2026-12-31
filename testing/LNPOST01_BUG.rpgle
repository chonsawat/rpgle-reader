     * ================================================================== 
     * PROGRAM    : LNPOST01                                              
     * DESCRIPTION: LOAN BATCH PAYMENT AND INTEREST POSTING ENGINE        
     * FORMAT     : TRADITIONAL FIXED-FORMAT RPGLE (COLUMN-BASED)         
     * CONVENTIONS: ALL IDENTIFIERS <= 10 CHARACTERS (IBM I STANDARD)     
     * ================================================================== 
     H DATEDIT(*YMD) DEBUG(*YES) OPTION(*SRCSTMT:*NODEBUGIO)                 
     *                                                                        
     * ------------------------------------------------------------------ 
     * FILE SPECIFICATIONS (F-SPECS)                                      
     * ------------------------------------------------------------------ 
     FLNPAYBAT  I    F             DISK    EXTFILE('QS36F/LNPAYBAT')    
     FLNMASTPF  U    F         10A DISK    KEYED EXTFILE('QS36F/LNMASTPF')
     FLNHISTPF  O    F             DISK    EXTFILE('QS36F/LNHISTPF')    
     FLNCTRLPF  U    F          4A DISK    KEYED EXTFILE('QS36F/LNCTRLPF')
     FLNERRRPT  O    F             PRINTER OFLIND(*IN99)                
     FLNAUDRPT  O    F             PRINTER OFLIND(*IN98)                
     *                                                                        
     * ------------------------------------------------------------------ 
     * DEFINITION SPECIFICATIONS (D-SPECS)                                
     * ------------------------------------------------------------------ 
     * PROGRAM STATUS DATA STRUCTURE (PSDS)                               
     DPGMSTS          SDS                                               
     DPGMNAM                   1     10A                                
     DPGMSTA                  11     15S 0                              
     DPRVSTA                  16     20S 0                              
     DSTMTNO                  21     28A                                
     DRTNNAM                  29     36A                                
     DPARMCT                  37     39S 0                              
     DEXCPTP                  40     42A                                
     DEXCPNO                  43     46A                                
     DJOBNAM                 244    253A                                
     DUSRNAM                 254    263A                                
     DJOBNUM                 264    269S 0                              
     *                                                                        
     * BATCH INPUT RECORD DATA STRUCTURE (LNPAYBAT)                       
     DBATREC           DS           120                                 
     DBTRECTYP                 1      2A                                
     DBTSEQNUM                 3      9S 0                              
     DBTACCTNO                10     19A                                
     DBTTRNDAT                20     27S 0                              
     DBTTRNCOD                28     30A                                
     DBTPAYAMT                31     43S 2                              
     DBTPAYMTH                44     45A                                
     DBTREFNUM                46     60A                                
     DBTBRCHCD                61     64A                                
     DBTTELLER                65     72A                                
     DBTRVSLFL                73     73A                                
     DBTFILLER                74    120A                                
     *                                                                        
     * LOAN MASTER RECORD DATA STRUCTURE (LNMASTPF)                       
     DMSTREC           DS           250                                 
     DMSACCTNO                 1     10A                                
     DMSCUSTID                11     20A                                
     DMSCUSTNM                21     50A                                
     DMSSTATCD                51     51A                                
     DMSPRODCD                52     55A                                
     DMSBRCHCD                56     59A                                
     DMSORIGDT                60     67S 0                              
     DMSMATDAT                68     75S 0                              
     DMSLSTPYD                76     83S 0                              
     DMSNXTDUED               84     91S 0                              
     DMSORIGAM                92    104P 2                              
     DMSPRINBL               105    117P 2                              
     DMSACCRIN               118    128P 2                              
     DMSLATEFE               129    137P 2                              
     DMSESCRBL               138    148P 2                              
     DMSINTRAT               149    155P 4                              
     DMSREGPMT               156    166P 2                              
     DMSDAYCNT               167    169A                                
     DMSDELQDY               170    173S 0                              
     DMSPYMCNT               174    177S 0                              
     DMSFILLER               178    250A                                
     *                                                                        
     * LOAN HISTORY OUTPUT DATA STRUCTURE (LNHISTPF)                      
     DHSTREC           DS           150                                 
     DHSACCTNO                 1     10A                                
     DHSTRNDAT                11     18S 0                              
     DHSSEQNUM                19     25S 0                              
     DHSTRNCOD                26     28A                                
     DHSTOTAMT                29     41P 2                              
     DHSPRNAPP                42     54P 2                              
     DHSINTAPP                55     65P 2                              
     DHSFEEAPP                66     74P 2                              
     DHSESCAPP                75     85P 2                              
     DHSNEWPRN                86     98P 2                              
     DHSREFNUM                99    113A                                
     DHSUSRNAM               114    123A                                
     DHSFILLER               124    150A                                
     *                                                                        
     * CONTROL PARAMETER DATA STRUCTURE (LNCTRLPF)                        
     DCTLREC           DS            80                                 
     DCTKEY                    1      4A                                
     DCTPROCDT                 5     12S 0                              
     DCTNXTSEQ                13     19S 0                              
     DCTMAXPMT                20     32P 2                              
     DCTLATEGR                33     35S 0                              
     DCTLATERA                36     40P 4                              
     DCTBATCHS                41     41A                                
     DCTFILLER                42     80A                                
     *                                                                        
     * STANDALONE WORKING VARIABLES & CONSTANTS (<= 10 CHARS)             
     DWRUNIDT          S              8S 0 INZ(0)                       
     DWRUNTIM          S              6S 0 INZ(0)                       
     DWPAGERR          S              5P 0 INZ(0)                       
     DWPAGAUD          S              5P 0 INZ(0)                       
     DWTOTREAD         S              9P 0 INZ(0)                       
     DWTOTPROC         S              9P 0 INZ(0)                       
     DWTOTERR          S              9P 0 INZ(0)                       
     DWTOTSKIP         S              9P 0 INZ(0)                       
     DWSUMAMT          S             15P 2 INZ(0)                       
     DWSUMPRN          S             15P 2 INZ(0)                       
     DWSUMINT          S             15P 2 INZ(0)                       
     DWSUMFEE          S             15P 2 INZ(0)                       
     DWSUMESC          S             15P 2 INZ(0)                       
     DWREMAMT          S             13P 2 INZ(0)                       
     DWAPPFEE          S              9P 2 INZ(0)                       
     DWAPPINT          S             11P 2 INZ(0)                       
     DWAPPPRN          S             13P 2 INZ(0)                       
     DWAPPESC          S             11P 2 INZ(0)                       
     DWNEWINT          S             11P 2 INZ(0)                       
     DWDLYINT          S             11P 6 INZ(0)                       
     DWDAYDIF          S              5P 0 INZ(0)                       
     DWDAYBAS          S              3P 0 INZ(365)                     
     DWERRCOD          S              6A   INZ(*BLANKS)                 
     DWERRMSG          S             50A   INZ(*BLANKS)                 
     DWVALIDF          S              1A   INZ('Y')                     
     DWEOFBAT          S              1A   INZ('N')                     
     DWCTLKEY          S              4A   INZ('MAIN')                  
     DWSAVSEQ          S              7S 0 INZ(0)                       
     DWIDX             S              3P 0 INZ(0)                       
     DWTRNDSC          S             25A   INZ(*BLANKS)                 
     DWNEWDUE          S              8S 0 INZ(0)                       
     DWYR              S              4S 0 INZ(0)                       
     DWMO              S              2S 0 INZ(0)                       
     DWDY              S              2S 0 INZ(0)                       
     DWLEAPFL          S              1A   INZ('N')                     
     DWREM4            S              4S 0 INZ(0)                       
     DWREM100          S              4S 0 INZ(0)                       
     DWREM400          S              4S 0 INZ(0)                       
     DCMAXAMT          C                   CONST(9999999.99)            
     DCACTSTS          C                   CONST('A')                   
     DCCLSSTS          C                   CONST('C')                   
     DCCHGOFF          C                   CONST('W')                   
     *                                                                        
     * ------------------------------------------------------------------ 
     * CALCULATION SPECIFICATIONS (C-SPECS) - MAINLINE LOGIC              
     * ------------------------------------------------------------------ 
     C                   EXSR      SRINIT                                   
     C                   IF        *IN90 = *OFF                             
     C                   DOW       WEOFBAT = 'N'                            
     C                   READ      LNPAYBAT                               50
     C                   IF        *IN50 = *ON                              
     C                   EVAL      WEOFBAT = 'Y'                            
     C                   ITER                                               
     C                   ENDIF                                              
     C                   ADD       1             WTOTREAD                   
     C                   SELECT                                             
     C                   WHEN      BTRECTYP = 'HD'                           
     C                   EXSR      SRHDRCHK                                 
     C                   WHEN      BTRECTYP = 'DT'                           
     C                   EXSR      SRPRCDTL                                 
     C                   WHEN      BTRECTYP = 'TR'                           
     C                   EXSR      SRTRLCHK                                 
     C                   OTHER                                              
     C                   ADD       1             WTOTSKIP                   
     C                   MOVEL     'ERR001'      WERRCOD                    
     C                   MOVEL     'INVALID RECORD TYPE'WERRMSG                    
     C                   EXSR      SRPRTERR                                 
     C                   ENDSL                                              
     C                   ENDDO                                              
     C                   ENDIF               
     C
     C                   EXSR      SRPRTERR
     C                               
     C                   EXSR      SRTERM                                   
     C                   EVAL      *INLR = *ON                              
     C                   RETURN                                             
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRINIT - INITIALIZE CONTROL PARAMETERS & REPORTS       
     * ------------------------------------------------------------------ 
     C     SRINIT        BEGSR                                              
     C                   TIME                    WRUNTIM                    
     C                   MOVEL     *DATE         WRUNIDT                    
     C                   EVAL      *IN90 = *OFF                             
     C     WCTLKEY       CHAIN     LNCTRLPF                           91    
     C                   IF        *IN91 = *ON                              
     C                   EVAL      *IN90 = *ON                              
     C                   MOVEL     'ERR900'      WERRCOD                    
     C                   MOVEL     'CONTROL RECORD MAIN NOT FOUND'WERRMSG                    
     C                   EXSR      SRPRTERR                                 
     C                   ELSE                                               
     C                   IF        CTBATCHS = 'Y'                           
     C                   EVAL      *IN90 = *ON                              
     C                   MOVEL     'ERR901'      WERRCOD                    
     C                   MOVEL     'BATCH ALREADY POSTED TODAY'WERRMSG                    
     C                   EXSR      SRPRTERR                                 
     C                   ELSE                                               
     C                   Z-ADD     CTNXTSEQ      WSAVSEQ                    
     C                   EXSR      SRHDRAUD                                 
     C                   EXSR      SRHDRERR                                 
     C                   ENDIF                                              
     C                   ENDIF                                              
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRHDRCHK - VALIDATE BATCH HEADER RECORD                
     * ------------------------------------------------------------------ 
     C     SRHDRCHK      BEGSR                                              
     C                   IF        BTTRNDAT <> CTPROCDT                           
     C                   MOVEL     'ERR002'      WERRCOD                    
     C                   MOVEL     'BATCH HEADER DATE MISMATCH'WERRMSG                    
     C                   EXSR      SRPRTERR                                 
     C                   EVAL      *IN90 = *ON                              
     C                   EVAL      WEOFBAT = 'Y'                            
     C                   ENDIF                                              
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRTRLCHK - RECONCILE BATCH TRAILER TOTALS              
     * ------------------------------------------------------------------ 
     C     SRTRLCHK      BEGSR                                              
     C                   IF        BTPAYAMT <> WSUMAMT                           
     C                   MOVEL     'ERR003'      WERRCOD                    
     C                   MOVEL     'BATCH TRAILER AMOUNT OUT OF BALANCE'WERRMSG                    
     C                   EXSR      SRPRTERR                                 
     C                   ENDIF                                              
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRPRCDTL - PROCESS INDIVIDUAL PAYMENT DETAIL RECORD    
     * ------------------------------------------------------------------ 
     C     SRPRCDTL      BEGSR                                              
     C                   EXSR      SRVALDTL                                 
     C                   IF        WVALIDF = 'N'                            
     C                   ADD       1             WTOTERR                    
     C                   EXSR      SRPRTERR                                 
     C                   LEAVESR                                            
     C                   ENDIF                                              
     * LOCK AND RETRIEVE LOAN MASTER RECORD                               
     C*N01Factor1+++++++Opcode(E)+Factor2+++++++Result++++++++Len++D+HiLoEq....Comments
     C     BTACCTNO      CHAIN     LNMASTPF                           92    
     C                   IF        *IN92 = *ON                              
     C                   ADD       1             WTOTERR                    
     C                   MOVEL     'ERR101'      WERRCOD                    
     C                   MOVEL     'LOAN ACCOUNT NOT FOUND IN MASTER'WERRMSG                    
     C                   EXSR      SRPRTERR                                 
     C                   LEAVESR                                            
     C                   ENDIF                                              
     * VALIDATE LOAN MASTER ACCOUNT STATUS                                
     C                   EXSR      SRVALMST                                 
     C                   IF        WVALIDF = 'N'                            
     C                   UNLOCK    LNMASTPF                                 
     C                   ADD       1             WTOTERR                    
     C                   EXSR      SRPRTERR                                 
     C                   LEAVESR                                            
     C                   ENDIF                                              
     * ACCRUE INTEREST AND APPLY PAYMENT WATERFALL                        
     C                   EXSR      SRCLCINT                                 
     C                   IF        BTRVSLFL = 'Y'                           
     C                   EXSR      SRREVERS                                 
     C                   ELSE                                               
     C                   EXSR      SRAPPLY                                  
     C                   ENDIF                                              
     * UPDATE MASTER, WRITE HISTORY, AND PRINT AUDIT LINE                 
     C                   EXSR      SRUPDMST                                 
     C                   EXSR      SRWRTHST                                 
     C                   EXSR      SRPRTAUD                                 
     C                   ADD       1             WTOTPROC                   
     C                   ADD       BTPAYAMT      WSUMAMT                    
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRVALDTL - VALIDATE DETAIL TRANSACTION FIELDS          
     * ------------------------------------------------------------------ 
     C     SRVALDTL      BEGSR                                              
     C                   EVAL      WVALIDF = 'Y'                            
     C                   CLEAR                   WERRCOD                    
     C                   CLEAR                   WERRMSG                    
     C                   IF        BTACCTNO = *BLANKS                           
     C                   EVAL      WVALIDF = 'N'                            
     C                   MOVEL     'ERR010'      WERRCOD                    
     C                   MOVEL     'ACCOUNT NUMBER CANNOT BE BLANK'WERRMSG                    
     C                   LEAVESR                                            
     C                   ENDIF                                              
     C                   IF        BTPAYAMT <= 0                            
     C                   EVAL      WVALIDF = 'N'                            
     C                   MOVEL     'ERR011'      WERRCOD                    
     C                   MOVEL     'PAYMENT AMOUNT MUST BE POSITIVE'WERRMSG                    
     C                   LEAVESR                                            
     C                   ENDIF                                              
     C                   IF        BTPAYAMT > CMAXAMT                           
     C                   EVAL      WVALIDF = 'N'                            
     C                   MOVEL     'ERR012'      WERRCOD                    
     C                   MOVEL     'PAYMENT EXCEEDS SINGLE TXN LIMIT'WERRMSG                    
     C                   LEAVESR                                            
     C                   ENDIF                                              
     C                   IF        BTTRNCOD <> 'PMT' AND BTTRNCOD <> 'PRN'                           
     C                   EVAL      WVALIDF = 'N'                            
     C                   MOVEL     'ERR013'      WERRCOD                    
     C                   MOVEL     'UNSUPPORTED TRANSACTION CODE'WERRMSG                    
     C                   LEAVESR                                            
     C                   ENDIF                                              
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRVALMST - VALIDATE LOAN MASTER ELIGIBILITY            
     * ------------------------------------------------------------------ 
     C     SRVALMST      BEGSR                                              
     C                   EVAL      WVALIDF = 'Y'                            
     C                   SELECT                                             
     C                   WHEN      MSSTATCD = CCLSSTS                           
     C                   EVAL      WVALIDF = 'N'                            
     C                   MOVEL     'ERR102'      WERRCOD                    
     C                   MOVEL     'LOAN ACCOUNT IS ALREADY CLOSED'WERRMSG                    
     C                   WHEN      MSSTATCD = CCHGOFF                           
     C                   EVAL      WVALIDF = 'N'                            
     C                   MOVEL     'ERR103'      WERRCOD                    
     C                   MOVEL     'ACCOUNT CHARGED OFF - MANUAL REQ'WERRMSG                    
     C                   WHEN      MSSTATCD <> CACTSTS                           
     C                   EVAL      WVALIDF = 'N'                            
     C                   MOVEL     'ERR104'      WERRCOD                    
     C                   MOVEL     'INVALID LOAN STATUS CODE'WERRMSG                    
     C                   ENDSL                                              
     C                   IF        WVALIDF = 'Y' AND BTRVSLFL <> 'Y'                           
     C                   IF        MSPRINBL <= 0 AND MSACCRIN <= 0                           
     C                   EVAL      WVALIDF = 'N'                            
     C                   MOVEL     'ERR105'      WERRCOD                    
     C                   MOVEL     'ZERO BALANCE - OVERPAYMENT BLOCKED'WERRMSG                    
     C                   ENDIF                                              
     C                   ENDIF                                              
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRCLCINT - CALCULATE ACCRUED INTEREST SINCE LAST PMT   
     * ------------------------------------------------------------------ 
     C     SRCLCINT      BEGSR                                              
     C                   Z-ADD     0             WNEWINT                    
     C                   Z-ADD     0             WDAYDIF                    
     C                   IF        MSDAYCNT = '360'                           
     C                   Z-ADD     360           WDAYBAS                    
     C                   ELSE                                               
     C                   Z-ADD     365           WDAYBAS                    
     C                   ENDIF                                              
     C                   IF        BTTRNDAT > MSLSTPYD AND MSPRINBL > 0                           
     C     BTTRNDAT      SUB       MSLSTPYD      WDAYDIF                    
     C                   IF        WDAYDIF > 30                             
     C                   Z-ADD     30            WDAYDIF                    
     C                   ENDIF                                              
     C     MSPRINBL      MULT      MSINTRAT      WDLYINT                    
     C     WDLYINT       DIV       WDAYBAS       WDLYINT                    
     C     WDLYINT       MULT(H)   WDAYDIF       WNEWINT                    
     C                   ADD       WNEWINT       MSACCRIN                   
     C                   ENDIF                                              
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRAPPLY - APPLY PAYMENT WATERFALL (FEE->INT->PRN->ESC) 
     * ------------------------------------------------------------------ 
     C     SRAPPLY       BEGSR                                              
     C                   Z-ADD     BTPAYAMT      WREMAMT                    
     C                   Z-ADD     0             WAPPFEE                    
     C                   Z-ADD     0             WAPPINT                    
     C                   Z-ADD     0             WAPPPRN                    
     C                   Z-ADD     0             WAPPESC                    
     * STEP 1: PRINCIPAL-ONLY CURTAILMENT IF CODE IS 'PRN'                
     C                   IF        BTTRNCOD = 'PRN'                           
     C                   IF        WREMAMT >= MSPRINBL                           
     C                   Z-ADD     MSPRINBL      WAPPPRN                    
     C                   SUB       WAPPPRN       WREMAMT                    
     C                   Z-ADD     WREMAMT       WAPPESC                    
     C                   ELSE                                               
     C                   Z-ADD     WREMAMT       WAPPPRN                    
     C                   ENDIF                                              
     C                   LEAVESR                                            
     C                   ENDIF                                              
     * STEP 2: COLLECT OUTSTANDING LATE FEES                              
     C                   IF        WREMAMT > 0 AND MSLATEFE > 0                           
     C                   IF        WREMAMT >= MSLATEFE                           
     C                   Z-ADD     MSLATEFE      WAPPFEE                    
     C                   ELSE                                               
     C                   Z-ADD     WREMAMT       WAPPFEE                    
     C                   ENDIF                                              
     C                   SUB       WAPPFEE       WREMAMT                    
     C                   ENDIF                                              
     * STEP 3: COLLECT ACCRUED INTEREST                                   
     C                   IF        WREMAMT > 0 AND MSACCRIN > 0                           
     C                   IF        WREMAMT >= MSACCRIN                           
     C                   Z-ADD     MSACCRIN      WAPPINT                    
     C                   ELSE                                               
     C                   Z-ADD     WREMAMT       WAPPINT                    
     C                   ENDIF                                              
     C                   SUB       WAPPINT       WREMAMT                    
     C                   ENDIF                                              
     * STEP 4: REDUCE PRINCIPAL BALANCE                                   
     C                   IF        WREMAMT > 0 AND MSPRINBL > 0                           
     C                   IF        WREMAMT >= MSPRINBL                           
     C                   Z-ADD     MSPRINBL      WAPPPRN                    
     C                   ELSE                                               
     C                   Z-ADD     WREMAMT       WAPPPRN                    
     C                   ENDIF                                              
     C                   SUB       WAPPPRN       WREMAMT                    
     C                   ENDIF                                              
     * STEP 5: ROUTE REMAINING OVERPAYMENT TO ESCROW                      
     C                   IF        WREMAMT > 0                              
     C                   Z-ADD     WREMAMT       WAPPESC                    
     C                   Z-ADD     0             WREMAMT                    
     C                   ENDIF                                              
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRREVERS - REVERSE PRIOR PAYMENT TRANSACTION           
     * ------------------------------------------------------------------ 
     C     SRREVERS      BEGSR                                              
     C                   Z-ADD     0             WAPPFEE                    
     C                   Z-ADD     0             WAPPINT                    
     C                   Z-ADD     0             WAPPESC                    
     C     0             SUB       BTPAYAMT      WAPPPRN                    
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRUPDMST - UPDATE LOAN MASTER BALANCES & DATES         
     * ------------------------------------------------------------------ 
     C     SRUPDMST      BEGSR                                              
     C                   SUB       WAPPFEE       MSLATEFE                   
     C                   SUB       WAPPINT       MSACCRIN                   
     C                   SUB       WAPPPRN       MSPRINBL                   
     C                   ADD       WAPPESC       MSESCRBL                   
     C                   ADD       WAPPFEE       WSUMFEE                    
     C                   ADD       WAPPINT       WSUMINT                    
     C                   ADD       WAPPPRN       WSUMPRN                    
     C                   ADD       WAPPESC       WSUMESC                    
     C                   IF        BTRVSLFL <> 'Y'                           
     C                   Z-ADD     BTTRNDAT      MSLSTPYD                   
     C                   ADD       1             MSPYMCNT                   
     C                   Z-ADD     0             MSDELQDY                   
     C                   EXSR      SRNXTDUE                                 
     C                   ELSE                                               
     C                   SUB       1             MSPYMCNT                   
     C                   ENDIF                                              
     C                   IF        MSPRINBL <= 0 AND MSACCRIN <= 0                           
     C                   EVAL      MSSTATCD = CCLSSTS                           
     C                   ENDIF                                              
     C                   UPDATE    MSTREC                                   
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRNXTDUE - ADVANCE NEXT DUE DATE BY ONE MONTH          
     * ------------------------------------------------------------------ 
     C     SRNXTDUE      BEGSR                                              
     C     MSNXTDUED     DIV       10000         WYR                        
     C                   MVR                     WNEWDUE                    
     C     WNEWDUE       DIV       100           WMO                        
     C                   MVR                     WDY                        
     C                   ADD       1             WMO                        
     C                   IF        WMO > 12                                 
     C                   Z-ADD     1             WMO                        
     C                   ADD       1             WYR                        
     C                   ENDIF                                              
     C                   EXSR      SRCHKLAP                                 
     C                   IF        WMO = 2 AND WDY > 28                           
     C                   IF        WLEAPFL = 'Y'                            
     C                   Z-ADD     29            WDY                        
     C                   ELSE                                               
     C                   Z-ADD     28            WDY                        
     C                   ENDIF                                              
     C                   ENDIF                                              
     C                   IF        WDY = 31                                 
     C                   IF        WMO = 4 OR WMO = 6 OR WMO = 9 OR WMO = 11                           
     C                   Z-ADD     30            WDY                        
     C                   ENDIF                                              
     C                   ENDIF                                              
     C     WYR           MULT      10000         MSNXTDUED                  
     C     WMO           MULT      100           WNEWDUE                    
     C                   ADD       WNEWDUE       MSNXTDUED                  
     C                   ADD       WDY           MSNXTDUED                  
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRCHKLAP - DETERMINE LEAP YEAR FOR FEBRUARY DUE DATES  
     * ------------------------------------------------------------------ 
     C     SRCHKLAP      BEGSR                                              
     C                   EVAL      WLEAPFL = 'N'                            
     C     WYR           DIV       4             WNEWDUE                    
     C                   MVR                     WREM4                      
     C     WYR           DIV       100           WNEWDUE                    
     C                   MVR                     WREM100                    
     C     WYR           DIV       400           WNEWDUE                    
     C                   MVR                     WREM400                    
     C                   IF        (WREM4 = 0 AND WREM100 <> 0) OR WREM400 = 0                           
     C                   EVAL      WLEAPFL = 'Y'                            
     C                   ENDIF                                              
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRWRTHST - WRITE LOAN TRANSACTION HISTORY RECORD       
     * ------------------------------------------------------------------ 
     C     SRWRTHST      BEGSR                                              
     C                   ADD       1             WSAVSEQ                    
     C                   CLEAR                   HSTREC                     
     C                   MOVEL     MSACCTNO      HSACCTNO                   
     C                   Z-ADD     BTTRNDAT      HSTRNDAT                   
     C                   Z-ADD     WSAVSEQ       HSSEQNUM                   
     C                   MOVEL     BTTRNCOD      HSTRNCOD                   
     C                   Z-ADD     BTPAYAMT      HSTOTAMT                   
     C                   Z-ADD     WAPPPRN       HSPRNAPP                   
     C                   Z-ADD     WAPPINT       HSINTAPP                   
     C                   Z-ADD     WAPPFEE       HSFEEAPP                   
     C                   Z-ADD     WAPPESC       HSESCAPP                   
     C                   Z-ADD     MSPRINBL      HSNEWPRN                   
     C                   MOVEL     BTREFNUM      HSREFNUM                   
     C                   MOVEL     USRNAM        HSUSRNAM                   
     C                   WRITE     HSTREC                                   
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRHDRAUD - PRINT AUDIT REPORT HEADER                   
     * ------------------------------------------------------------------ 
     C     SRHDRAUD      BEGSR                                              
     C                   ADD       1             WPAGAUD                    
     C                   EXCEPT    AUDHDR                                   
     C                   EVAL      *IN98 = *OFF                             
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRPRTAUD - PRINT POSTED TRANSACTION AUDIT LINE         
     * ------------------------------------------------------------------ 
     C     SRPRTAUD      BEGSR                                              
     C                   IF        *IN98 = *ON                              
     C                   EXSR      SRHDRAUD                                 
     C                   ENDIF                                              
     C                   EXCEPT    AUDDTL                                   
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRHDRERR - PRINT ERROR EXCEPTION REPORT HEADER         
     * ------------------------------------------------------------------ 
     C     SRHDRERR      BEGSR                                              
     C                   ADD       1             WPAGERR                    
     C                   EXCEPT    ERRHDR                                   
     C                   EVAL      *IN99 = *OFF                             
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRPRTERR - PRINT REJECTED TRANSACTION EXCEPTION LINE   
     * ------------------------------------------------------------------ 
     C     SRPRTERR      BEGSR                                              
     C                   IF        *IN99 = *ON                              
     C                   EXSR      SRHDRERR                                 
     C                   ENDIF                                              
     C                   EXCEPT    ERRDTL                                   
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * SUBROUTINE: SRTERM - UPDATE CONTROL FILE & PRINT BATCH SUMMARY     
     * ------------------------------------------------------------------ 
     C     SRTERM        BEGSR                                              
     C                   IF        *IN90 = *OFF                             
     C                   Z-ADD     WSAVSEQ       CTNXTSEQ                   
     C                   EVAL      CTBATCHS = 'Y'                           
     C                   UPDATE    CTLREC                                   
     C                   ENDIF                                              
     C                   EXCEPT    AUDTOT                                   
     C                   ENDSR                                              
     *                                                                        
     * ------------------------------------------------------------------ 
     * OUTPUT SPECIFICATIONS (O-SPECS) - AUDIT & ERROR PRINTER FILES      
     * ------------------------------------------------------------------ 
     OLNAUDRPT  E            AUDHDR         2 01                        
     O                       PGMNAM              10                     
     O                       'LOAN PAYMENT AUDIT'      75               
     O                       'DATE:'            105                     
     O                       WRUNIDT       Y    115                     
     O                       'PAGE:'            124                     
     O                       WPAGAUD       Z    130                     
     OLNAUDRPT  E            AUDDTL         1                           
     O                       MSACCTNO            12                     
     O                       MSCUSTNM            44                     
     O                       BTTRNCOD            49                     
     O                       BTPAYAMT      J     65                     
     O                       WAPPFEE       J     78                     
     O                       WAPPINT       J     93                     
     O                       WAPPPRN       J    110                     
     O                       MSPRINBL      J    128                     
     OLNAUDRPT  E            AUDTOT      2  1                           
     O                       'TOTAL READ :'      20                     
     O                       WTOTREAD      J     32                     
     O                       'TOTAL POSTED:'      52                    
     O                       WTOTPROC      J     64                     
     O                       'TOTAL AMOUNT:'      85                    
     O                       WSUMAMT       J    105                     
     OLNERRRPT  E            ERRHDR         2 01                        
     O                       PGMNAM              10                     
     O                       'LOAN PAYMENT ERRORS'      76              
     O                       'DATE:'            105                     
     O                       WRUNIDT       Y    115                     
     O                       'PAGE:'            124                     
     O                       WPAGERR       Z    130                     
     OLNERRRPT  E            ERRDTL         1                           
     O                       BTSEQNUM      Z     10                     
     O                       BTACCTNO            22                     
     O                       BTPAYAMT      J     38                     
     O                       WERRCOD             47                     
     O                       WERRMSG            100                     
