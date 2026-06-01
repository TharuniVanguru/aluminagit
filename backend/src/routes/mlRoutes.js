// ==========================================
// IMPORTS
// ==========================================
const express =
  require("express");

const path =
  require("path");

const {
  spawn,
} = require("child_process");


// ==========================================
// ROUTER
// ==========================================
const router =
  express.Router();


// ==========================================
// GET ML RECOMMENDATIONS
// GET /ml/recommendations/:studentName
// ==========================================
router.get(
  "/recommendations/:studentName",
  async (req, res) => {

    try {

      const studentName =
        req.params.studentName;

      if (!studentName) {

        return res.status(400).json({

          success: false,

          message:
            "Student name is required",

        });

      }


      // Path to Python ML script
      const scriptPath =
        path.join(
          __dirname,
          "../../../ml-case-study/mongodb_ml_api.py"
        );


      // Use py on Windows, python on other systems
      const pythonCommand =
        process.platform === "win32"
          ? "python"
          : "python3";


      const pythonProcess =
        spawn(
          pythonCommand,
          [
            scriptPath,
            studentName,
          ]
        );


      let output = "";
      let errorOutput = "";


      pythonProcess.stdout.on(
        "data",
        (data) => {

          output +=
            data.toString();

        }
      );


      pythonProcess.stderr.on(
        "data",
        (data) => {

          errorOutput +=
            data.toString();

        }
      );


      pythonProcess.on(
        "close",
        (code) => {

          try {

            if (errorOutput) {

              console.log(
                "PYTHON STDERR:",
                errorOutput
              );

            }


            if (!output) {

              return res.status(500).json({

                success: false,

                message:
                  "No output received from ML script",

                error:
                  errorOutput,

              });

            }


            const result =
              JSON.parse(output);


            if (!result.success) {

              return res.status(400).json(result);

            }


            return res.status(200).json(result);

          }

          catch (parseError) {

            console.log(
              "ML PARSE ERROR:",
              parseError
            );

            console.log(
              "RAW PYTHON OUTPUT:",
              output
            );

            return res.status(500).json({

              success: false,

              message:
                "Unable to parse ML recommendation output",

              rawOutput:
                output,

              error:
                errorOutput,

            });

          }

        }
      );

    }

    catch (error) {

      console.log(
        "ML ROUTE ERROR:",
        error
      );

      return res.status(500).json({

        success: false,

        message:
          "Server error while generating ML recommendations",

      });

    }

  }
);


// ==========================================
// EXPORT ROUTER
// ==========================================
module.exports =
  router;